"""Reports and the dashboard.

All money numbers come from the stored sale totals and the cost captured on each
line at the moment of sale, so a price change later never rewrites history.
"""
import datetime
from decimal import Decimal

from django.db.models import Count, DecimalField, F, Min, Q, Sum, Value
from django.db.models.functions import Coalesce, TruncDate
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from accounts.models import AuditLog
from accounts.permissions import has_perm
from catalog.models import Batch, Category, Medicine, PharmacySettings, Purchase, Supplier
from sales.models import Sale, SaleItem, Shift

ZERO = Decimal("0")


def parse_date(value, default):
    if not value:
        return default
    try:
        return datetime.date.fromisoformat(str(value)[:10])
    except ValueError:
        return default


def range_dates(request, default_days=0):
    today = timezone.localdate()
    date_from = parse_date(request.query_params.get("from"), today - datetime.timedelta(days=default_days))
    date_to = parse_date(request.query_params.get("to"), today)
    if date_from > date_to:
        date_from, date_to = date_to, date_from
    return date_from, date_to


def sales_between(date_from, date_to, user=None):
    qs = Sale.objects.filter(created_at__date__gte=date_from, created_at__date__lte=date_to)
    if user is not None:
        qs = qs.filter(cashier=user)
    return qs


def sale_profit(sale):
    """Revenue the pharmacy keeps minus what the stock cost, after returns."""
    revenue = Decimal(sale.total) - Decimal(sale.returned_total) - Decimal(sale.tax)
    cost = ZERO
    for item in sale.items.all():
        cost += Decimal(item.unit_cost) * (item.quantity - item.returned_quantity)
    return revenue, cost


def profit_totals(sales):
    revenue = cost = ZERO
    for sale in sales:
        r, c = sale_profit(sale)
        revenue += r
        cost += c
    return revenue, cost, revenue - cost


def pct(part, whole):
    if not whole:
        return 0
    return round(float(part) / float(whole) * 100, 1)


@api_view(["GET"])
def dashboard(request):
    user = request.user
    wide = has_perm(user, "reports.view")
    settings_row = PharmacySettings.load()
    today = timezone.localdate()
    yesterday = today - datetime.timedelta(days=1)
    scope = None if wide else user

    today_sales = list(sales_between(today, today, scope).exclude(status="voided")
                       .prefetch_related("items"))
    yest_sales = list(sales_between(yesterday, yesterday, scope).exclude(status="voided")
                      .prefetch_related("items"))
    revenue, cost, profit = profit_totals(today_sales)
    y_revenue, _, y_profit = profit_totals(yest_sales)
    orders = len(today_sales)
    avg_basket = (revenue / orders) if orders else ZERO

    series = []
    start = today - datetime.timedelta(days=13)
    daily = {row["day"]: row for row in
             sales_between(start, today, scope).exclude(status="voided")
             .annotate(day=TruncDate("created_at"))
             .values("day")
             .annotate(revenue=Sum("total"), orders=Count("id"))
             .order_by("day")}
    for i in range(14):
        day = start + datetime.timedelta(days=i)
        row = daily.get(day)
        series.append({"date": day.isoformat(),
                       "revenue": float(row["revenue"]) if row else 0.0,
                       "orders": row["orders"] if row else 0})

    hourly = [0] * 24
    for sale in today_sales:
        hourly[timezone.localtime(sale.created_at).hour] += 1

    payload = {
        "scope": "pharmacy" if wide else "mine",
        "today": {
            "orders": orders,
            "revenue": str(revenue),
            "profit": str(profit),
            "avg_basket": str(avg_basket.quantize(Decimal("0.01"))),
            "items_sold": sum(i.quantity - i.returned_quantity for s in today_sales for i in s.items.all()),
            "discounts": str(sum((s.discount for s in today_sales), ZERO)),
            "returns": str(sum((s.returned_total for s in today_sales), ZERO)),
            "revenue_change": pct(revenue - y_revenue, y_revenue) if y_revenue else None,
            "orders_change": pct(orders - len(yest_sales), len(yest_sales)) if yest_sales else None,
            "profit_change": pct(profit - y_profit, y_profit) if y_profit else None,
        },
        "series": series,
        "hourly": hourly,
        "shift": None,
    }
    shift = Shift.objects.filter(user=user, status=Shift.Status.OPEN).first()
    if shift:
        payload["shift"] = {"id": shift.id, "number": shift.number,
                            "opened_at": shift.opened_at,
                            "sales_total": str(shift.cash_sales())}

    if not wide:
        payload["my_products"] = [
            {"name": row["name"], "quantity": row["quantity"], "revenue": str(row["revenue"])}
            for row in SaleItem.objects.filter(sale__in=today_sales)
            .values("name").annotate(quantity=Sum("quantity"),
                                     revenue=Sum(F("unit_price") * F("quantity"),
                                                 output_field=DecimalField()))
            .order_by("-quantity")[:5]
        ]
        return Response(payload)

    warn_until = today + datetime.timedelta(days=settings_row.expiry_warn_days)
    stock = Medicine.objects.annotate(
        stock_total=Coalesce(Sum("batches__quantity"), Value(0)),
        nearest_expiry_date=Min("batches__expiry_date", filter=Q(batches__quantity__gt=0)),
        expired_qty=Coalesce(Sum("batches__quantity",
                                 filter=Q(batches__expiry_date__lt=today)), Value(0)),
    )
    low_stock = stock.filter(stock_total__gt=0, stock_total__lte=F("reorder_level")).order_by("stock_total")[:6]
    out_stock = stock.filter(stock_total__lte=0).order_by("name")[:6]
    expiring = stock.filter(nearest_expiry_date__gte=today,
                            nearest_expiry_date__lte=warn_until).order_by("nearest_expiry_date")[:6]
    expired = stock.filter(expired_qty__gt=0).order_by("name")[:6]

    top = (SaleItem.objects.filter(sale__in=today_sales)
           .values("name").annotate(quantity=Sum("quantity"),
                                    revenue=Sum(F("unit_price") * F("quantity"),
                                                output_field=DecimalField()))
           .order_by("-revenue")[:5])
    recent = (Sale.objects.select_related("cashier").exclude(status="voided")
              .order_by("-created_at")[:6])

    payload.update({
        "alerts": {
            "low_stock": [{"id": m.id, "name": m.name, "stock": m.stock, "reorder_level": m.reorder_level}
                          for m in low_stock],
            "out_of_stock": [{"id": m.id, "name": m.name} for m in out_stock],
            "expiring": [{"id": m.id, "name": m.name, "expiry": m.nearest_expiry}
                         for m in expiring],
            "expired": [{"id": m.id, "name": m.name, "quantity": m.expired_qty} for m in expired],
            "counts": {
                "low_stock": stock.filter(stock_total__gt=0, stock_total__lte=F("reorder_level")).count(),
                "out_of_stock": stock.filter(stock_total__lte=0).count(),
                "expiring": stock.filter(nearest_expiry_date__gte=today,
                                         nearest_expiry_date__lte=warn_until).count(),
                "expired": stock.filter(expired_qty__gt=0).count(),
            },
        },
        "top_products": [{"name": r["name"], "quantity": r["quantity"], "revenue": str(r["revenue"])}
                         for r in top],
        "recent_sales": [{"id": s.id, "number": s.number, "total": str(s.total),
                          "created_at": s.created_at, "cashier": s.cashier_name,
                          "payment_method": s.payment_method} for s in recent],
        "stock_value": {
            "cost": str(Medicine.objects.aggregate(
                v=Coalesce(Sum(F("batches__quantity") * F("batches__cost_price"),
                               output_field=DecimalField()), Value(0)))["v"]),
            "retail": str(Medicine.objects.aggregate(
                v=Coalesce(Sum(F("batches__quantity") * F("sell_price"),
                               output_field=DecimalField()), Value(0)))["v"]),
            "medicines": Medicine.objects.filter(is_active=True).count(),
        },
        "supplier_balance": str(Purchase.objects.aggregate(
            v=Coalesce(Sum(F("total") - F("paid"), output_field=DecimalField()), Value(0)))["v"]),
    })
    return Response(payload)


@api_view(["GET"])
def sales_report(request):
    if not has_perm(request.user, "reports.view"):
        return Response({"detail": "التقارير للصيدلي فقط."}, status=403)
    date_from, date_to = range_dates(request, 6)
    sales = list(sales_between(date_from, date_to).prefetch_related("items"))
    live = [s for s in sales if s.status != Sale.Status.VOIDED]

    by_day = {}
    for sale in live:
        day = timezone.localtime(sale.created_at).date().isoformat()
        bucket = by_day.setdefault(day, {"date": day, "orders": 0, "revenue": ZERO, "returns": ZERO,
                                         "discounts": ZERO, "cost": ZERO, "profit": ZERO})
        revenue, cost = sale_profit(sale)
        bucket["orders"] += 1
        bucket["revenue"] += revenue
        bucket["returns"] += Decimal(sale.returned_total)
        bucket["discounts"] += Decimal(sale.discount)
        bucket["cost"] += cost
        bucket["profit"] += revenue - cost
    rows = [{k: (str(v) if isinstance(v, Decimal) else v) for k, v in by_day[d].items()}
            for d in sorted(by_day)]

    revenue, cost, profit = profit_totals(live)
    payment = {}
    for row in (Sale.objects.filter(id__in=[s.id for s in live])
                .values("payment_method").annotate(count=Count("id"), total=Sum("total"))):
        payment[row["payment_method"]] = {"count": row["count"], "total": str(row["total"])}
    return Response({
        "from": date_from.isoformat(), "to": date_to.isoformat(),
        "totals": {
            "orders": len(live),
            "voided": len(sales) - len(live),
            "revenue": str(revenue),
            "cost": str(cost),
            "profit": str(profit),
            "margin": pct(profit, revenue),
            "discounts": str(sum((Decimal(s.discount) for s in live), ZERO)),
            "returns": str(sum((Decimal(s.returned_total) for s in live), ZERO)),
            "avg_basket": str((revenue / len(live)).quantize(Decimal("0.01")) if live else ZERO),
            "items_sold": sum(i.quantity - i.returned_quantity for s in live for i in s.items.all()),
        },
        "rows": rows,
        "payments": payment,
    })


@api_view(["GET"])
def products_report(request):
    if not has_perm(request.user, "reports.view"):
        return Response({"detail": "التقارير للصيدلي فقط."}, status=403)
    date_from, date_to = range_dates(request, 29)
    limit = min(int(request.query_params.get("limit") or 25), 100)
    ordering = request.query_params.get("ordering") or "-revenue"
    items = (SaleItem.objects.filter(sale__created_at__date__gte=date_from,
                                     sale__created_at__date__lte=date_to)
             .exclude(sale__status=Sale.Status.VOIDED)
             .select_related("medicine"))
    agg = {}
    for item in items:
        net_qty = item.quantity - item.returned_quantity
        if net_qty <= 0:
            continue
        key = item.medicine_id or item.name
        bucket = agg.setdefault(key, {"name": item.name, "medicine": item.medicine_id,
                                      "quantity": 0, "revenue": ZERO, "cost": ZERO})
        share = Decimal(item.line_total) / item.quantity
        bucket["quantity"] += net_qty
        bucket["revenue"] += share * net_qty
        bucket["cost"] += Decimal(item.unit_cost) * net_qty
    rows = []
    for bucket in agg.values():
        bucket["profit"] = bucket["revenue"] - bucket["cost"]
        bucket["margin"] = pct(bucket["profit"], bucket["revenue"])
        rows.append({k: (str(v) if isinstance(v, Decimal) else v) for k, v in bucket.items()})
    key = {"-revenue": lambda r: -float(r["revenue"]), "revenue": lambda r: float(r["revenue"]),
           "-quantity": lambda r: -r["quantity"], "quantity": lambda r: r["quantity"],
           "-profit": lambda r: -float(r["profit"])}.get(ordering, lambda r: -float(r["revenue"]))
    rows.sort(key=key)
    return Response({"from": date_from.isoformat(), "to": date_to.isoformat(), "rows": rows[:limit]})


@api_view(["GET"])
def expiry_report(request):
    if not has_perm(request.user, "reports.view"):
        return Response({"detail": "التقارير للصيدلي فقط."}, status=403)
    today = timezone.localdate()
    days = int(request.query_params.get("days") or PharmacySettings.load().expiry_warn_days)
    batches = (Batch.objects.filter(quantity__gt=0).select_related("medicine", "supplier")
               .order_by(F("expiry_date").asc(nulls_last=True)))
    rows = []
    for batch in batches:
        if not batch.expiry_date:
            continue
        delta = (batch.expiry_date - today).days
        if delta > days:
            continue
        rows.append({
            "id": batch.id, "medicine": batch.medicine_id, "name": batch.medicine.name,
            "batch_no": batch.batch_no, "expiry_date": batch.expiry_date.isoformat(),
            "days_left": delta, "quantity": batch.quantity,
            "cost_value": str(Decimal(batch.cost_price) * batch.quantity),
            "retail_value": str(Decimal(batch.medicine.sell_price) * batch.quantity),
            "supplier": batch.supplier.name if batch.supplier else "",
            "state": "expired" if delta < 0 else ("critical" if delta <= 30 else "warning"),
        })
    return Response({"today": today.isoformat(), "days": days, "rows": rows,
                     "expired_value": str(sum((Decimal(r["cost_value"]) for r in rows if r["days_left"] < 0), ZERO)),
                     "at_risk_value": str(sum((Decimal(r["cost_value"]) for r in rows if r["days_left"] >= 0), ZERO))})


@api_view(["GET"])
def stock_report(request):
    if not has_perm(request.user, "reports.view"):
        return Response({"detail": "التقارير للصيدلي فقط."}, status=403)
    today = timezone.localdate()
    categories = (Category.objects.annotate(
        units=Coalesce(Sum("medicines__batches__quantity"), Value(0)),
        cost_value=Coalesce(Sum(F("medicines__batches__quantity") * F("medicines__batches__cost_price"),
                                output_field=DecimalField()), Value(0)),
        retail_value=Coalesce(Sum(F("medicines__batches__quantity") * F("medicines__sell_price"),
                                  output_field=DecimalField()), Value(0)),
    ).order_by("-cost_value"))
    medicines = Medicine.objects.annotate(
        stock_total=Coalesce(Sum("batches__quantity"), Value(0)),
        nearest_expiry_date=Min("batches__expiry_date", filter=Q(batches__quantity__gt=0)),
    ).select_related("category").order_by("stock_total")
    rows = []
    for m in medicines:
        if m.stock_total <= 0:
            state = "out"
        elif m.stock_total <= m.reorder_level:
            state = "low"
        elif m.nearest_expiry_date and m.nearest_expiry_date < today:
            state = "expired"
        else:
            state = "ok"
        rows.append({"id": m.id, "name": m.name, "category": m.category.name if m.category else "",
                     "stock": m.stock_total, "reorder_level": m.reorder_level,
                     "cost_value": str(Decimal(m.cost_price) * m.stock_total),
                     "retail_value": str(Decimal(m.sell_price) * m.stock_total),
                     "nearest_expiry": m.nearest_expiry_date, "state": state})
    return Response({
        "totals": {
            "medicines": len(rows),
            "units": sum(r["stock"] for r in rows),
            "cost_value": str(sum((Decimal(r["cost_value"]) for r in rows), ZERO)),
            "retail_value": str(sum((Decimal(r["retail_value"]) for r in rows), ZERO)),
            "low": len([r for r in rows if r["state"] == "low"]),
            "out": len([r for r in rows if r["state"] == "out"]),
            "expired": len([r for r in rows if r["state"] == "expired"]),
        },
        "categories": [{"name": c.name or "بدون تصنيف", "units": c.units,
                        "cost_value": str(c.cost_value), "retail_value": str(c.retail_value)}
                       for c in categories],
        "rows": rows,
    })


@api_view(["GET"])
def suppliers_report(request):
    if not has_perm(request.user, "reports.view"):
        return Response({"detail": "التقارير للصيدلي فقط."}, status=403)
    date_from, date_to = range_dates(request, 29)
    rows = []
    for supplier in Supplier.objects.all():
        purchases = Purchase.objects.filter(supplier=supplier, purchase_date__gte=date_from,
                                            purchase_date__lte=date_to)
        total = purchases.aggregate(v=Coalesce(Sum("total"), Value(0, output_field=DecimalField())))["v"]
        paid = purchases.aggregate(v=Coalesce(Sum("paid"), Value(0, output_field=DecimalField())))["v"]
        all_time = Purchase.objects.filter(supplier=supplier).aggregate(
            t=Coalesce(Sum("total"), Value(0, output_field=DecimalField())),
            p=Coalesce(Sum("paid"), Value(0, output_field=DecimalField())))
        rows.append({"id": supplier.id, "name": supplier.name, "phone": supplier.phone,
                     "purchases": str(total), "paid": str(paid),
                     "period_balance": str(Decimal(total) - Decimal(paid)),
                     "balance": str(Decimal(all_time["t"]) - Decimal(all_time["p"])),
                     "invoices": purchases.count()})
    rows.sort(key=lambda r: -float(r["purchases"]))
    return Response({"from": date_from.isoformat(), "to": date_to.isoformat(), "rows": rows})


@api_view(["GET"])
def cashiers_report(request):
    if not has_perm(request.user, "reports.view"):
        return Response({"detail": "التقارير للصيدلي فقط."}, status=403)
    date_from, date_to = range_dates(request, 6)
    sales = list(sales_between(date_from, date_to).exclude(status="voided").prefetch_related("items"))
    by_user = {}
    for sale in sales:
        key = sale.cashier_id or 0
        bucket = by_user.setdefault(key, {"id": key, "name": sale.cashier_name or "—",
                                          "orders": 0, "revenue": ZERO, "profit": ZERO,
                                          "discounts": ZERO, "returns": ZERO})
        revenue, cost = sale_profit(sale)
        bucket["orders"] += 1
        bucket["revenue"] += revenue
        bucket["profit"] += revenue - cost
        bucket["discounts"] += Decimal(sale.discount)
        bucket["returns"] += Decimal(sale.returned_total)
    rows = []
    for bucket in by_user.values():
        bucket["avg_basket"] = str((bucket["revenue"] / bucket["orders"]).quantize(Decimal("0.01")))
        rows.append({k: (str(v) if isinstance(v, Decimal) else v) for k, v in bucket.items()})
    rows.sort(key=lambda r: -float(r["revenue"]))
    return Response({"from": date_from.isoformat(), "to": date_to.isoformat(), "rows": rows})


@api_view(["GET"])
def audit_report(request):
    if not has_perm(request.user, "audit.view"):
        return Response({"detail": "سجل التدقيق للصيدلي فقط."}, status=403)
    qs = AuditLog.objects.select_related("user")
    if request.query_params.get("action"):
        qs = qs.filter(action__icontains=request.query_params["action"])
    date_from, date_to = range_dates(request, 6)
    qs = qs.filter(created_at__date__gte=date_from, created_at__date__lte=date_to)
    page = int(request.query_params.get("page") or 1)
    size = min(int(request.query_params.get("page_size") or 50), 200)
    total = qs.count()
    rows = qs[(page - 1) * size: page * size]
    return Response({"count": total, "results": [
        {"id": a.id, "at": a.created_at, "user": a.user.display_name if a.user else "—",
         "action": a.action, "entity": a.entity, "entity_id": a.entity_id, "detail": a.detail}
        for a in rows]})
