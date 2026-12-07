"""Sale, return, void and shift logic. Everything here is atomic."""
from decimal import ROUND_HALF_UP, Decimal

from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from catalog.models import Medicine, PharmacySettings, money
from catalog.services import allocate, record_movement, restock

from .models import (Sale, SaleAllocation, SaleItem, SaleReturn, SaleReturnItem,
                     Shift)


def _decimal(value, field="القيمة"):
    try:
        return Decimal(str(value or 0)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    except Exception:
        raise ValidationError({"detail": f"{field} غير صحيحة."})


def current_shift(user):
    return Shift.objects.filter(user=user, status=Shift.Status.OPEN).order_by("-opened_at").first()


def create_sale(payload, user):
    settings_row = PharmacySettings.load()
    items = payload.get("items") or []
    if not items:
        raise ValidationError({"detail": "السلة فارغة."})
    client_uuid = (payload.get("client_uuid") or "").strip() or None
    if client_uuid:
        existing = Sale.objects.filter(client_uuid=client_uuid).first()
        if existing:
            return existing, False

    shift = current_shift(user)
    if settings_row.require_shift and not shift:
        raise ValidationError({"detail": "افتح وردية أولاً قبل تسجيل أي بيع."})

    medicine_ids = []
    for row in items:
        try:
            medicine_ids.append(int(row.get("medicine")))
        except (TypeError, ValueError):
            raise ValidationError({"detail": "بند بدون دواء صحيح."})

    with transaction.atomic():
        medicines = {m.id: m for m in Medicine.objects.select_for_update().filter(id__in=medicine_ids)}
        if len(medicines) != len(set(medicine_ids)):
            raise ValidationError({"detail": "أحد الأدوية في السلة غير موجود."})

        requires_rx = []
        cleaned = []
        for row in items:
            medicine = medicines[int(row["medicine"])]
            if not medicine.is_active:
                raise ValidationError({"detail": f"«{medicine.name}» غير متاح للبيع حالياً."})
            try:
                quantity = int(row.get("quantity"))
            except (TypeError, ValueError):
                raise ValidationError({"detail": f"كمية غير صحيحة للدواء «{medicine.name}»."})
            if quantity <= 0:
                raise ValidationError({"detail": f"كمية غير صحيحة للدواء «{medicine.name}»."})
            unit_price = _decimal(row.get("unit_price", medicine.sell_price), "قيمة البيع")
            if unit_price < 0:
                raise ValidationError({"detail": "سعر البيع لا يكون سالباً."})
            item_discount = _decimal(row.get("discount"), "الخصم")
            if item_discount < 0 or item_discount > unit_price * quantity:
                raise ValidationError({"detail": f"خصم غير صحيح على «{medicine.name}»."})
            if medicine.requires_prescription:
                requires_rx.append(medicine.name)
            cleaned.append({"medicine": medicine, "quantity": quantity, "unit_price": unit_price,
                            "discount": item_discount})

        prescription = payload.get("prescription") or {}
        if requires_rx and settings_row.enforce_prescription:
            if not (prescription.get("doctor") or prescription.get("no") or prescription.get("patient")):
                raise ValidationError({
                    "detail": "أدوية روشتة في السلة: " + "، ".join(requires_rx) + ". سجّل بيانات الروشتة أولاً.",
                    "code": "prescription_required",
                })

        subtotal = sum((c["unit_price"] * c["quantity"] - c["discount"] for c in cleaned), Decimal("0"))
        discount_type = payload.get("discount_type") or "amount"
        discount_value = _decimal(payload.get("discount_value"), "الخصم")
        if discount_value < 0:
            raise ValidationError({"detail": "الخصم لا يكون سالباً."})
        if discount_type == "percent":
            discount_value = min(discount_value, Decimal("100"))
            discount = (subtotal * discount_value / Decimal("100"))
        else:
            discount = discount_value
        discount = min(discount, subtotal)
        discount = money(discount)
        taxable = subtotal - discount
        tax_rate = _decimal(settings_row.vat_rate, "نسبة الضريبة")
        tax = money(taxable * tax_rate / Decimal("100")) if tax_rate else Decimal("0.00")
        total = money(taxable + tax)

        payment_method = payload.get("payment_method") or "cash"
        if payment_method not in dict(Sale.Payment.choices):
            raise ValidationError({"detail": "طريقة دفع غير معروفة."})
        paid = _decimal(payload.get("paid"), "المبلغ المدفوع")
        if payment_method != "cash":
            paid = total
        if paid < total:
            raise ValidationError({"detail": f"المبلغ المدفوع أقل من الإجمالي ({total})."})

        customer = None
        if payload.get("customer"):
            from catalog.models import Customer
            customer = Customer.objects.filter(pk=payload["customer"]).first()

        sale = Sale.objects.create(
            client_uuid=client_uuid,
            cashier=user,
            cashier_name=getattr(user, "display_name", str(user)),
            shift=shift,
            customer=customer,
            customer_name=customer.name if customer else "",
            subtotal=money(subtotal),
            discount_type=discount_type,
            discount_value=discount_value,
            discount=discount,
            tax_rate=tax_rate,
            tax=tax,
            total=total,
            paid=paid,
            change=money(paid - total),
            payment_method=payment_method,
            has_prescription=bool(requires_rx),
            prescription_doctor=(prescription.get("doctor") or "")[:150],
            prescription_patient=(prescription.get("patient") or "")[:150],
            prescription_no=(prescription.get("no") or "")[:60],
            notes=(payload.get("notes") or "")[:250],
        )

        for c in cleaned:
            medicine = c["medicine"]
            allocations = allocate(medicine, c["quantity"])
            total_cost = sum((batch.cost_price * taken for batch, taken in allocations), Decimal("0"))
            unit_cost = money(total_cost / c["quantity"]) if c["quantity"] else Decimal("0.00")
            line_total = money(c["unit_price"] * c["quantity"] - c["discount"])
            item = SaleItem.objects.create(
                sale=sale, medicine=medicine, name=medicine.name,
                barcode=medicine.barcode or "", quantity=c["quantity"],
                unit_price=c["unit_price"], unit_cost=unit_cost, discount=c["discount"],
                line_total=line_total, requires_prescription=medicine.requires_prescription,
            )
            for batch, taken in allocations:
                SaleAllocation.objects.create(sale_item=item, batch=batch, quantity=taken,
                                              unit_cost=batch.cost_price)
                record_movement(medicine=medicine, batch=batch, kind="sale", quantity=-taken,
                                unit_cost=batch.cost_price, reference_type="sale",
                                reference_id=sale.pk, user=user)
    sale.refresh_from_db()
    return sale, True


def void_sale(sale, user, reason):
    if sale.status == Sale.Status.VOIDED:
        raise ValidationError({"detail": "الفاتورة ملغاة بالفعل."})
    if sale.status == Sale.Status.RETURNED:
        raise ValidationError({"detail": "الفاتورة مرتجعة بالكامل."})
    with transaction.atomic():
        sale = Sale.objects.select_for_update().get(pk=sale.pk)
        for item in sale.items.select_related("medicine"):
            for allocation in item.allocations.select_related("batch"):
                remaining = allocation.quantity - allocation.returned_quantity
                if remaining > 0 and allocation.batch_id:
                    batch = allocation.batch
                    batch.quantity = F("quantity") + remaining
                    batch.save(update_fields=["quantity", "updated_at"])
                    record_movement(medicine=item.medicine, batch=batch, kind="sale_void",
                                    quantity=remaining, unit_cost=allocation.unit_cost,
                                    reference_type="sale", reference_id=sale.pk,
                                    note=reason, user=user)
                allocation.returned_quantity = allocation.quantity
                allocation.save(update_fields=["returned_quantity"])
            item.returned_quantity = item.quantity
            item.save(update_fields=["returned_quantity"])
        sale.status = Sale.Status.VOIDED
        sale.voided_at = timezone.now()
        sale.voided_by = user
        sale.void_reason = reason[:250]
        sale.save(update_fields=["status", "voided_at", "voided_by", "void_reason"])
    return sale


def create_return(sale, payload, user):
    rows = payload.get("items") or []
    if not rows:
        raise ValidationError({"detail": "حدد الأصناف المرتجعة."})
    reason = (payload.get("reason") or "").strip()
    if not reason:
        raise ValidationError({"detail": "سبب الإرجاع مطلوب."})
    with transaction.atomic():
        sale = Sale.objects.select_for_update().get(pk=sale.pk)
        if sale.status == Sale.Status.VOIDED:
            raise ValidationError({"detail": "لا يمكن الإرجاع من فاتورة ملغاة."})
        sale_return = SaleReturn.objects.create(
            sale=sale, user=user, reason=reason[:250],
            refund_method=payload.get("refund_method") or sale.payment_method,
        )
        refund_total = Decimal("0")
        for row in rows:
            try:
                quantity = int(row.get("quantity"))
            except (TypeError, ValueError):
                raise ValidationError({"detail": "كمية مرتجعة غير صحيحة."})
            if quantity <= 0:
                continue
            try:
                item = sale.items.select_related("medicine").get(pk=row.get("item"))
            except SaleItem.DoesNotExist:
                raise ValidationError({"detail": "صنف غير موجود في الفاتورة."})
            if quantity > item.remaining_quantity:
                raise ValidationError({
                    "detail": f"لا يمكن إرجاع {quantity} من «{item.name}»؛ المتبقي {item.remaining_quantity} فقط."
                })
            remaining = quantity
            for allocation in item.allocations.select_related("batch").order_by("id"):
                available = allocation.quantity - allocation.returned_quantity
                if available <= 0 or remaining <= 0:
                    continue
                take = min(available, remaining)
                if allocation.batch_id:
                    restock(allocation.batch, take, user=user, kind="sale_return",
                            reference_type="sale_return", reference_id=sale_return.pk,
                            note=reason)
                allocation.returned_quantity += take
                allocation.save(update_fields=["returned_quantity"])
                remaining -= take
            item.returned_quantity += quantity
            item.save(update_fields=["returned_quantity"])

            unit_refund = (item.line_total / item.quantity) if item.quantity else Decimal("0")
            amount = money(unit_refund * quantity)
            refund_total += amount
            SaleReturnItem.objects.create(sale_return=sale_return, sale_item=item,
                                          quantity=quantity, unit_price=item.unit_price,
                                          amount=amount)
        if refund_total <= 0:
            raise ValidationError({"detail": "لم يتم تحديد أي كمية للإرجاع."})
        sale_return.total = money(refund_total)
        sale_return.save(update_fields=["total"])
        sale.returned_total = money(sale.returned_total + refund_total)
        if all(i.remaining_quantity == 0 for i in sale.items.all()):
            sale.status = Sale.Status.RETURNED
        sale.save(update_fields=["returned_total", "status"])
    return sale_return


def open_shift(user, opening_float=0, notes=""):
    if current_shift(user):
        raise ValidationError({"detail": "لديك وردية مفتوحة بالفعل."})
    return Shift.objects.create(user=user, opening_float=_decimal(opening_float, "النقدية الافتتاحية"),
                                notes=(notes or "")[:250])


def close_shift(shift, counted_cash, notes=""):
    if shift.status == Shift.Status.CLOSED:
        raise ValidationError({"detail": "الوردية مغلقة بالفعل."})
    counted = _decimal(counted_cash, "النقدية المعدودة")
    expected = money(Decimal(shift.opening_float) + shift.cash_sales() - shift.cash_refunds())
    shift.counted_cash = counted
    shift.expected_cash = expected
    shift.difference = money(counted - expected)
    shift.closed_at = timezone.now()
    shift.status = Shift.Status.CLOSED
    shift.notes = (notes or shift.notes)[:250]
    shift.save()
    return shift
