import datetime
from decimal import Decimal

from django.db.models import Count, DecimalField, F, Max, Min, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from accounts.models import log
from accounts.permissions import HasPermission, ReadOnlyOrPermission, has_perm

from .models import (Batch, Category, Customer, Medicine, PharmacySettings, Purchase,
                     StockMovement, Supplier)
from .serializers import (BatchSerializer, CategorySerializer, CustomerSerializer,
                          MedicineSerializer, MedicineWriteSerializer,
                          PharmacySettingsSerializer, PurchaseSerializer,
                          StockMovementSerializer, SupplierSerializer)
from .services import adjust_stock, receive_purchase, write_off_expired


def medicines_queryset():
    today = timezone.localdate()
    return (Medicine.objects.select_related("category", "default_supplier")
            .annotate(
                stock_total=Coalesce(Sum("batches__quantity"), Value(0)),
                nearest_expiry_date=Min("batches__expiry_date", filter=Q(batches__quantity__gt=0)),
                expired_quantity=Coalesce(Sum("batches__quantity",
                                              filter=Q(batches__expiry_date__lt=today)), Value(0)),
            ))


@api_view(["GET", "PATCH"])
def settings_view(request):
    row = PharmacySettings.load()
    if request.method == "PATCH":
        if not has_perm(request.user, "settings.manage"):
            return Response({"detail": "إعدادات الصيدلية للصيدلي فقط."}, status=403)
        serializer = PharmacySettingsSerializer(row, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log(request.user, "settings.updated", "settings", 1, serializer.validated_data)
        return Response(PharmacySettingsSerializer(row).data)
    return Response(PharmacySettingsSerializer(row).data)


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.annotate(medicines_count=Count("medicines"))
    serializer_class = CategorySerializer
    permission_classes = [ReadOnlyOrPermission.of("catalog.manage")]
    pagination_class = None

    def perform_destroy(self, instance):
        if instance.medicines.exists():
            raise ValidationError({"detail": "لا يمكن حذف تصنيف مرتبط بأدوية."})
        instance.delete()


class SupplierViewSet(viewsets.ModelViewSet):
    serializer_class = SupplierSerializer
    permission_classes = [HasPermission.of("suppliers.manage")]

    def get_queryset(self):
        qs = Supplier.objects.annotate(
            purchases_total=Coalesce(Sum("purchases__total"), Value(0, output_field=DecimalField())),
            paid_total=Coalesce(Sum("purchases__paid"), Value(0, output_field=DecimalField())),
            medicines_count=Count("medicines", distinct=True),
        )
        q = self.request.query_params.get("q")
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(phone__icontains=q) | Q(contact_person__icontains=q))
        return qs.order_by("name")

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        rows = response.data["results"] if isinstance(response.data, dict) else response.data
        for row in rows:
            row["balance"] = str(Decimal(str(row.get("purchases_total") or 0)) -
                                 Decimal(str(row.get("paid_total") or 0)))
        return response

    def perform_destroy(self, instance):
        if instance.purchases.exists():
            raise ValidationError({"detail": "لا يمكن حذف مورد له فواتير توريد."})
        instance.delete()


class CustomerViewSet(viewsets.ModelViewSet):
    serializer_class = CustomerSerializer
    permission_classes = [HasPermission.of("customers.manage")]

    def get_queryset(self):
        qs = Customer.objects.annotate(
            visits=Count("sales", filter=Q(sales__status="completed"), distinct=True),
            spent=Coalesce(Sum("sales__total", filter=Q(sales__status="completed")),
                           Value(0, output_field=DecimalField())),
            last_visit=Max("sales__created_at", filter=Q(sales__status="completed")),
        )
        q = self.request.query_params.get("q")
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(phone__icontains=q))
        return qs.order_by("name")


class MedicineViewSet(viewsets.ModelViewSet):
    permission_classes = [ReadOnlyOrPermission.of("catalog.manage")]

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return MedicineWriteSerializer
        return MedicineSerializer

    def get_queryset(self):
        qs = medicines_queryset()
        params = self.request.query_params
        q = params.get("q")
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(name_en__icontains=q) |
                           Q(generic_name__icontains=q) | Q(barcode__iexact=q) |
                           Q(barcode__icontains=q))
        category = params.get("category")
        if category:
            qs = qs.filter(category_id=category)
        status_filter = params.get("status")
        today = timezone.localdate()
        warn = today + datetime.timedelta(days=PharmacySettings.load().expiry_warn_days)
        if status_filter == "low":
            qs = qs.filter(stock_total__lte=F("reorder_level"), stock_total__gt=0)
        elif status_filter == "out":
            qs = qs.filter(stock_total__lte=0)
        elif status_filter == "expiring":
            qs = qs.filter(nearest_expiry_date__gte=today, nearest_expiry_date__lte=warn)
        elif status_filter == "expired":
            qs = qs.filter(expired_quantity__gt=0)
        elif status_filter == "rx":
            qs = qs.filter(requires_prescription=True)
        elif status_filter == "inactive":
            qs = qs.filter(is_active=False)
        ordering = params.get("ordering") or "name"
        allowed = {"name", "-name", "stock_total", "-stock_total", "sell_price", "-sell_price",
                   "nearest_expiry_date", "-nearest_expiry_date", "updated_at", "-updated_at"}
        if ordering in allowed:
            qs = qs.order_by(ordering)
        return qs

    def perform_create(self, serializer):
        medicine = serializer.save()
        log(self.request.user, "medicine.created", "medicine", medicine.id, {"name": medicine.name})

    def perform_update(self, serializer):
        medicine = serializer.save()
        log(self.request.user, "medicine.updated", "medicine", medicine.id, {"name": medicine.name})

    def perform_destroy(self, instance):
        if instance.sale_items.exists():
            instance.is_active = False
            instance.save(update_fields=["is_active"])
            log(self.request.user, "medicine.archived", "medicine", instance.id, {"name": instance.name})
            return
        log(self.request.user, "medicine.deleted", "medicine", instance.id, {"name": instance.name})
        instance.delete()

    @action(detail=True, methods=["get"], url_path="batches")
    def batches(self, request, pk=None):
        medicine = self.get_object()
        rows = medicine.batches.select_related("supplier").order_by(F("expiry_date").asc(nulls_last=True))
        return Response(BatchSerializer(rows, many=True).data)

    @action(detail=True, methods=["post"], url_path="adjust-stock")
    def adjust(self, request, pk=None):
        if not has_perm(request.user, "stock.adjust"):
            return Response({"detail": "تسوية المخزون للصيدلي فقط."}, status=403)
        medicine = self.get_object()
        try:
            delta = int(request.data.get("quantity"))
        except (TypeError, ValueError):
            raise ValidationError({"detail": "أدخل كمية صحيحة."})
        reason = (request.data.get("reason") or "").strip()
        adjust_stock(medicine=medicine, delta=delta, reason=reason, user=request.user,
                     expiry_date=request.data.get("expiry_date") or None,
                     batch_no=request.data.get("batch_no") or "")
        log(request.user, "stock.adjusted", "medicine", medicine.id,
            {"delta": delta, "reason": reason})
        refreshed = medicines_queryset().get(pk=medicine.pk)
        return Response(MedicineSerializer(refreshed, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="write-off-batch")
    def write_off(self, request, pk=None):
        if not has_perm(request.user, "stock.adjust"):
            return Response({"detail": "الإتلاف للصيدلي فقط."}, status=403)
        medicine = self.get_object()
        try:
            batch = medicine.batches.get(pk=request.data.get("batch"))
        except Batch.DoesNotExist:
            raise ValidationError({"detail": "التشغيلة غير موجودة."})
        quantity = write_off_expired(batch, request.user, request.data.get("note") or "")
        log(request.user, "stock.written_off", "batch", batch.id,
            {"medicine": medicine.name, "quantity": quantity})
        return Response({"ok": True, "quantity": quantity})


@api_view(["GET"])
def medicine_lookup(request):
    """POS search: barcode first, then name / generic name. Returns sellable batches."""
    code = (request.query_params.get("code") or "").strip()
    limit = min(int(request.query_params.get("limit") or 12), 30)
    qs = medicines_queryset().filter(is_active=True)
    if code:
        exact = qs.filter(barcode__iexact=code).first()
        if exact:
            row = MedicineSerializer(exact, context={"request": request}).data
            row["batches"] = [{"id": b.id, "expiry_date": b.expiry_date, "quantity": b.quantity}
                              for b in exact.sellable_batches()]
            return Response({"results": [row], "exact": True})
        qs = qs.filter(Q(name__icontains=code) | Q(name_en__icontains=code) |
                       Q(generic_name__icontains=code) | Q(barcode__icontains=code))
    rows = list(qs.order_by("name")[:limit])
    data = MedicineSerializer(rows, many=True, context={"request": request}).data
    by_id = {m.id: m for m in rows}
    for row in data:
        medicine = by_id[row["id"]]
        row["batches"] = [
            {"id": b.id, "expiry_date": b.expiry_date, "quantity": b.quantity}
            for b in medicine.sellable_batches()
        ]
    return Response({"results": data, "exact": False})


@api_view(["GET"])
def stock_movements(request):
    qs = StockMovement.objects.select_related("medicine", "user", "batch")
    if not has_perm(request.user, "reports.view"):
        qs = qs.filter(user=request.user)
    medicine = request.query_params.get("medicine")
    kind = request.query_params.get("kind")
    date_from = request.query_params.get("from")
    date_to = request.query_params.get("to")
    if medicine:
        qs = qs.filter(medicine_id=medicine)
    if kind:
        qs = qs.filter(kind=kind)
    if date_from:
        qs = qs.filter(created_at__date__gte=date_from)
    if date_to:
        qs = qs.filter(created_at__date__lte=date_to)
    page = int(request.query_params.get("page") or 1)
    size = min(int(request.query_params.get("page_size") or 50), 200)
    total = qs.count()
    rows = qs[(page - 1) * size: page * size]
    return Response({"count": total, "results": StockMovementSerializer(rows, many=True).data})


class PurchaseViewSet(viewsets.ModelViewSet):
    serializer_class = PurchaseSerializer
    permission_classes = [HasPermission.of("purchases.manage")]
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        qs = Purchase.objects.select_related("supplier", "created_by").prefetch_related("items")
        q = self.request.query_params.get("q")
        supplier = self.request.query_params.get("supplier")
        date_from = self.request.query_params.get("from")
        date_to = self.request.query_params.get("to")
        if q:
            qs = qs.filter(Q(number__icontains=q) | Q(invoice_no__icontains=q) |
                           Q(supplier__name__icontains=q))
        if supplier:
            qs = qs.filter(supplier_id=supplier)
        if date_from:
            qs = qs.filter(purchase_date__gte=date_from)
        if date_to:
            qs = qs.filter(purchase_date__lte=date_to)
        return qs

    def create(self, request, *args, **kwargs):
        data = request.data
        supplier = None
        if data.get("supplier"):
            try:
                supplier = Supplier.objects.get(pk=data["supplier"])
            except Supplier.DoesNotExist:
                raise ValidationError({"detail": "المورد غير موجود."})
        purchase = receive_purchase(
            supplier=supplier,
            items=data.get("items") or [],
            invoice_no=data.get("invoice_no") or "",
            purchase_date=data.get("purchase_date") or timezone.localdate(),
            discount=data.get("discount") or 0,
            paid=data.get("paid") or 0,
            notes=data.get("notes") or "",
            user=request.user,
        )
        log(request.user, "purchase.created", "purchase", purchase.id,
            {"number": purchase.number, "total": str(purchase.total)})
        return Response(PurchaseSerializer(purchase).data, status=status.HTTP_201_CREATED)
