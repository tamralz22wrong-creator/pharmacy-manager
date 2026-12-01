import datetime
from decimal import Decimal
from django.contrib.auth import authenticate
from django.db.models import F, Q, Sum, Count, DecimalField, ExpressionWrapper
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import viewsets, status, mixins
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, BasePermission, SAFE_METHODS
from rest_framework.response import Response
from .models import *
from .serializers import *
from .permissions import *


@api_view(["POST"])
@permission_classes([AllowAny])
def login(request):
    u = authenticate(username=request.data.get("username"), password=request.data.get("password"))
    if not u: return Response({"detail": "Wrong username or password."}, status=400)
    t, _ = Token.objects.get_or_create(user=u)
    return Response({"token": t.key, "username": u.username, "is_admin": u.is_staff, "role": role_of(u)})


@api_view(["GET"])
def me(request):
    return Response({"username": request.user.username, "is_admin": request.user.is_staff, "role": role_of(request.user)})


class MedicineViewSet(viewsets.ModelViewSet):
    permission_classes = [PharmacistWriteOnly]
    serializer_class = MedicineSerializer
    def get_queryset(self):
        qs = Medicine.objects.select_related("supplier")
        q = self.request.query_params.get("q"); f = self.request.query_params.get("filter")
        if q: qs = qs.filter(Q(name__icontains=q) | Q(generic_name__icontains=q) | Q(barcode__icontains=q) | Q(category__icontains=q))
        if f == "low": qs = qs.filter(quantity__lte=F("min_quantity"))
        elif f == "expiring":
            qs = qs.filter(expiry_date__isnull=False, expiry_date__lte=datetime.date.today() + datetime.timedelta(days=90))
        return qs


class SupplierViewSet(viewsets.ModelViewSet):
    permission_classes = [PharmacistOnly]
    queryset = Supplier.objects.all().order_by("name"); serializer_class = SupplierSerializer


class CustomerViewSet(viewsets.ModelViewSet):
    permission_classes = [CashierCanAddEdit]
    queryset = Customer.objects.all().order_by("name"); serializer_class = CustomerSerializer


class SaleViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = SaleSerializer
    def get_queryset(self):
        qs = Sale.objects.select_related("customer", "cashier").prefetch_related("items")
        a, b = self.request.query_params.get("from"), self.request.query_params.get("to")
        if a: qs = qs.filter(created_at__date__gte=a)
        if b: qs = qs.filter(created_at__date__lte=b)
        if role_of(self.request.user) != "pharmacist": qs = qs.filter(cashier=self.request.user)
        return qs


class PurchaseViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [PharmacistOnly]
    serializer_class = PurchaseSerializer
    queryset = Purchase.objects.select_related("supplier").prefetch_related("items")


@api_view(["GET"])
@permission_classes([PharmacistOnly])
def dashboard(request):
    today = timezone.localdate()
    ts = Sale.objects.filter(created_at__date=today)
    profit_expr = ExpressionWrapper((F("unit_price") - F("unit_cost")) * F("quantity"), output_field=DecimalField())
    start = today - datetime.timedelta(days=6)
    daily = {r["d"]: r["t"] for r in Sale.objects.filter(created_at__date__gte=start)
             .annotate(d=TruncDate("created_at")).values("d").annotate(t=Sum("total"))}
    chart = [{"date": (start + datetime.timedelta(days=i)).isoformat(),
              "total": float(daily.get(start + datetime.timedelta(days=i), 0))} for i in range(7)]
    top = (SaleItem.objects.filter(sale__created_at__date__gte=today - datetime.timedelta(days=29))
           .values("name").annotate(qty=Sum("quantity")).order_by("-qty")[:5])
    sv = Medicine.objects.aggregate(c=Sum(F("cost_price") * F("quantity"), output_field=DecimalField()),
                                    r=Sum(F("sell_price") * F("quantity"), output_field=DecimalField()))
    return Response({
        "today_sales": ts.count(), "today_revenue": ts.aggregate(t=Sum("total"))["t"] or 0,
        "today_profit": (SaleItem.objects.filter(sale__created_at__date=today).aggregate(p=Sum(profit_expr))["p"] or 0)
                        - (ts.aggregate(d=Sum("discount"))["d"] or 0),
        "medicines": Medicine.objects.count(),
        "low_stock": Medicine.objects.filter(quantity__lte=F("min_quantity")).count(),
        "expired": Medicine.objects.filter(expiry_date__lt=today).count(),
        "expiring_soon": Medicine.objects.filter(expiry_date__gte=today, expiry_date__lte=today + datetime.timedelta(days=90)).count(),
        "stock_cost": sv["c"] or 0, "stock_retail": sv["r"] or 0,
        "chart": chart, "top": list(top),
    })


@api_view(["GET"])
@permission_classes([PharmacistOnly])
def report(request):
    a = request.query_params.get("from") or timezone.localdate().isoformat()
    b = request.query_params.get("to") or a
    sales = Sale.objects.filter(created_at__date__gte=a, created_at__date__lte=b)
    items = SaleItem.objects.filter(sale__in=sales)
    profit_expr = ExpressionWrapper((F("unit_price") - F("unit_cost")) * F("quantity"), output_field=DecimalField())
    gross = items.aggregate(p=Sum(profit_expr))["p"] or 0
    disc = sales.aggregate(d=Sum("discount"))["d"] or 0
    return Response({
        "count": sales.count(), "revenue": sales.aggregate(t=Sum("total"))["t"] or 0,
        "discounts": disc, "profit": gross - disc,
        "top": list(items.values("name").annotate(qty=Sum("quantity"), revenue=Sum(F("unit_price") * F("quantity"), output_field=DecimalField())).order_by("-qty")[:15]),
    })
