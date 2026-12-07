from decimal import Decimal

from django.db.models import Prefetch, Q
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from accounts.models import log
from accounts.permissions import HasPermission, has_perm

from .models import Sale, SaleAllocation, SaleItem, Shift
from .serializers import SaleSerializer, ShiftSerializer
from .services import close_shift, create_return, create_sale, current_shift, open_shift, void_sale


class SaleViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin,
                  viewsets.GenericViewSet):
    serializer_class = SaleSerializer
    permission_classes = [HasPermission.of("pos.sell")]

    def get_queryset(self):
        qs = (Sale.objects.select_related("cashier", "customer")
              .prefetch_related(Prefetch("items", queryset=SaleItem.objects.prefetch_related(
                  Prefetch("allocations", queryset=SaleAllocation.objects.select_related("batch"))))))
        if not has_perm(self.request.user, "sales.view_all"):
            qs = qs.filter(cashier=self.request.user)
        params = self.request.query_params
        if params.get("from"):
            qs = qs.filter(created_at__date__gte=params["from"])
        if params.get("to"):
            qs = qs.filter(created_at__date__lte=params["to"])
        if params.get("status"):
            qs = qs.filter(status=params["status"])
        if params.get("payment_method"):
            qs = qs.filter(payment_method=params["payment_method"])
        if params.get("cashier") and has_perm(self.request.user, "sales.view_all"):
            qs = qs.filter(cashier_id=params["cashier"])
        if params.get("q"):
            q = params["q"]
            qs = qs.filter(Q(number__icontains=q) | Q(customer_name__icontains=q) |
                           Q(customer__phone__icontains=q) | Q(items__name__icontains=q)).distinct()
        if params.get("medicine"):
            qs = qs.filter(items__medicine_id=params["medicine"]).distinct()
        return qs

    def create(self, request, *args, **kwargs):
        sale, created = create_sale(request.data, request.user)
        log(request.user, "sale.created" if created else "sale.duplicate_ignored", "sale", sale.id,
            {"number": sale.number, "total": str(sale.total)})
        serializer = self.get_serializer(sale)
        return Response(serializer.data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def void(self, request, pk=None):
        if not has_perm(request.user, "sales.void"):
            return Response({"detail": "إلغاء الفواتير للصيدلي فقط."}, status=403)
        sale = self.get_object()
        reason = (request.data.get("reason") or "").strip()
        if not reason:
            raise ValidationError({"detail": "سبب الإلغاء مطلوب."})
        sale = void_sale(sale, request.user, reason)
        log(request.user, "sale.voided", "sale", sale.id, {"number": sale.number, "reason": reason})
        return Response(self.get_serializer(sale).data)

    @action(detail=True, methods=["post"], url_path="return")
    def return_items(self, request, pk=None):
        if not has_perm(request.user, "sales.return"):
            return Response({"detail": "الإرجاع للصيدلي فقط."}, status=403)
        sale = self.get_object()
        sale_return = create_return(sale, request.data, request.user)
        log(request.user, "sale.returned", "sale", sale.id,
            {"number": sale.number, "return": sale_return.number, "total": str(sale_return.total)})
        sale.refresh_from_db()
        return Response(self.get_serializer(sale).data)


class ShiftViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ShiftSerializer
    permission_classes = [HasPermission.of("pos.sell")]

    def get_queryset(self):
        qs = Shift.objects.select_related("user").prefetch_related("sales")
        if not has_perm(self.request.user, "shift.manage"):
            qs = qs.filter(user=self.request.user)
        return qs

    @action(detail=False, methods=["get"])
    def current(self, request):
        shift = current_shift(request.user)
        if not shift:
            return Response({"open": False, "shift": None})
        return Response({"open": True, "shift": self.get_serializer(shift).data})

    @action(detail=False, methods=["post"])
    def open(self, request):
        shift = open_shift(request.user, request.data.get("opening_float") or 0,
                           request.data.get("notes") or "")
        log(request.user, "shift.opened", "shift", shift.id, {"float": str(shift.opening_float)})
        return Response(self.get_serializer(shift).data, status=201)

    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        shift = self.get_object()
        if shift.user_id != request.user.id and not has_perm(request.user, "shift.manage"):
            return Response({"detail": "لا يمكنك إغلاق وردية مستخدم آخر."}, status=403)
        shift = close_shift(shift, request.data.get("counted_cash") or 0, request.data.get("notes") or "")
        log(request.user, "shift.closed", "shift", shift.id,
            {"difference": str(shift.difference), "counted": str(shift.counted_cash)})
        return Response(self.get_serializer(shift).data)
