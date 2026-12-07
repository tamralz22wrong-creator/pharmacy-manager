"""Stock operations. Every change goes through here so the ledger stays complete."""
from decimal import Decimal

from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import (Batch, Medicine, Purchase, PurchaseItem, StockMovement,
                     Supplier, money)


def record_movement(*, medicine, batch, kind, quantity, unit_cost=0, reference_type="",
                    reference_id="", note="", user=None):
    return StockMovement.objects.create(
        medicine=medicine,
        batch=batch,
        kind=kind,
        quantity=quantity,
        unit_cost=money(unit_cost),
        reference_type=reference_type,
        reference_id=str(reference_id or ""),
        note=note,
        user=user if getattr(user, "is_authenticated", False) else None,
    )


def allocate(medicine, quantity, on_date=None, allow_expired=False):
    """Take ``quantity`` units from the batches that expire first.

    Locks the batch rows, so two cashiers selling the last box cannot both win.
    Returns [(batch, taken)] or raises with the real available number.
    """
    quantity = int(quantity)
    if quantity <= 0:
        raise ValidationError({"detail": "الكمية يجب أن تكون أكبر من صفر."})
    on_date = on_date or timezone.localdate()
    batches = medicine.batches.select_for_update().filter(quantity__gt=0)
    if not allow_expired:
        batches = batches.filter(Q(expiry_date__isnull=True) | Q(expiry_date__gte=on_date))
    batches = batches.order_by(F("expiry_date").asc(nulls_last=True), "id")

    remaining = quantity
    taken = []
    for batch in batches:
        if remaining <= 0:
            break
        take = min(batch.quantity, remaining)
        batch.quantity -= take
        batch.save(update_fields=["quantity", "updated_at"])
        taken.append((batch, take))
        remaining -= take
    if remaining > 0:
        available = quantity - remaining
        raise ValidationError({
            "detail": f"الكمية المتاحة من «{medicine.name}» هي {available} فقط، والمطلوب {quantity}."
        })
    return taken


def restock(batch, quantity, user=None, kind=StockMovement.Kind.SALE_RETURN,
            reference_type="", reference_id="", note=""):
    quantity = int(quantity)
    if quantity <= 0:
        return
    batch.quantity = F("quantity") + quantity
    batch.save(update_fields=["quantity", "updated_at"])
    batch.refresh_from_db(fields=["quantity"])
    record_movement(medicine=batch.medicine, batch=batch, kind=kind, quantity=quantity,
                    unit_cost=batch.cost_price, reference_type=reference_type,
                    reference_id=reference_id, note=note, user=user)


def adjust_stock(*, medicine, delta, reason, user, batch=None, expiry_date=None, batch_no=""):
    """Manual correction: positive adds a lot, negative takes stock out FEFO."""
    delta = int(delta)
    if delta == 0:
        raise ValidationError({"detail": "أدخل كمية مختلفة عن الصفر."})
    if not reason.strip():
        raise ValidationError({"detail": "سبب التسوية مطلوب لسجل التدقيق."})
    with transaction.atomic():
        medicine = Medicine.objects.select_for_update().get(pk=medicine.pk)
        if delta > 0:
            if batch is None:
                batch = Batch.objects.create(
                    medicine=medicine, batch_no=batch_no or "تسوية",
                    expiry_date=expiry_date, quantity=0, cost_price=medicine.cost_price,
                )
            batch.quantity = F("quantity") + delta
            batch.save(update_fields=["quantity", "updated_at"])
            record_movement(medicine=medicine, batch=batch, kind=StockMovement.Kind.ADJUSTMENT,
                            quantity=delta, unit_cost=batch.cost_price, reference_type="adjustment",
                            note=reason, user=user)
        else:
            for taken_batch, taken in allocate(medicine, abs(delta), allow_expired=True):
                record_movement(medicine=medicine, batch=taken_batch,
                                kind=StockMovement.Kind.ADJUSTMENT, quantity=-taken,
                                unit_cost=taken_batch.cost_price, reference_type="adjustment",
                                note=reason, user=user)
    medicine.refresh_from_db()
    return medicine


def write_off_expired(batch, user, note=""):
    with transaction.atomic():
        batch = Batch.objects.select_for_update().get(pk=batch.pk)
        if batch.quantity <= 0:
            raise ValidationError({"detail": "هذه التشغيلة لا تحتوي على كمية."})
        quantity = batch.quantity
        batch.quantity = 0
        batch.save(update_fields=["quantity", "updated_at"])
        record_movement(medicine=batch.medicine, batch=batch, kind=StockMovement.Kind.EXPIRY,
                        quantity=-quantity, unit_cost=batch.cost_price,
                        reference_type="expiry", reference_id=batch.pk,
                        note=note or "إتلاف تشغيلة منتهية الصلاحية", user=user)
    return quantity


def receive_purchase(*, supplier, items, invoice_no="", purchase_date=None, discount=0,
                     paid=0, notes="", user=None):
    """Record a supplier invoice and put every line into stock as its own lot."""
    if not items:
        raise ValidationError({"detail": "أضف بنداً واحداً على الأقل."})
    purchase_date = purchase_date or timezone.localdate()
    with transaction.atomic():
        purchase = Purchase.objects.create(
            supplier=supplier, invoice_no=invoice_no, purchase_date=purchase_date,
            discount=money(discount), paid=money(paid), notes=notes, created_by=user,
        )
        subtotal = Decimal("0")
        for row in items:
            try:
                medicine = Medicine.objects.select_for_update().get(pk=row["medicine"])
            except Medicine.DoesNotExist:
                raise ValidationError({"detail": "دواء غير موجود في البند المحدد."})
            quantity = int(row.get("quantity") or 0)
            unit_cost = money(row.get("unit_cost") or 0)
            if quantity <= 0:
                raise ValidationError({"detail": f"كمية غير صحيحة للدواء «{medicine.name}»."})
            if unit_cost < 0:
                raise ValidationError({"detail": "سعر التكلفة لا يكون سالباً."})
            expiry = row.get("expiry_date") or None
            batch_no = (row.get("batch_no") or "").strip()

            batch = None
            if batch_no or expiry:
                batch = Batch.objects.filter(medicine=medicine, batch_no=batch_no,
                                             expiry_date=expiry).first()
            if batch is None:
                batch = Batch.objects.create(medicine=medicine, batch_no=batch_no,
                                             expiry_date=expiry, quantity=0,
                                             cost_price=unit_cost, supplier=supplier)
            else:
                batch.cost_price = unit_cost
                batch.supplier = supplier or batch.supplier
            batch.quantity = F("quantity") + quantity
            batch.save()
            batch.refresh_from_db(fields=["quantity"])
            record_movement(medicine=medicine, batch=batch, kind=StockMovement.Kind.PURCHASE,
                            quantity=quantity, unit_cost=unit_cost,
                            reference_type="purchase", reference_id=purchase.pk,
                            note=invoice_no, user=user)

            line_total = money(unit_cost * quantity)
            subtotal += line_total
            PurchaseItem.objects.create(
                purchase=purchase, medicine=medicine, name=medicine.name,
                batch_no=batch_no, expiry_date=expiry, quantity=quantity,
                unit_cost=unit_cost, line_total=line_total,
            )
            # Latest landed cost is what the shelf is worth now.
            medicine.cost_price = unit_cost
            medicine.save(update_fields=["cost_price", "updated_at"])

        purchase.subtotal = money(subtotal)
        purchase.total = money(subtotal - money(discount))
        purchase.save(update_fields=["subtotal", "total"])
    return purchase
