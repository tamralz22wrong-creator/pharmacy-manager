from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone

from catalog.models import MONEY, Customer, Medicine, money


class Shift(models.Model):
    """A cash drawer session: opening float, sales, counted cash at close."""

    class Status(models.TextChoices):
        OPEN = "open", "مفتوحة"
        CLOSED = "closed", "مغلقة"

    number = models.CharField(max_length=30, unique=True, blank=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="shifts")
    opened_at = models.DateTimeField(default=timezone.now)
    opening_float = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    closed_at = models.DateTimeField(null=True, blank=True)
    counted_cash = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    expected_cash = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    difference = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)
    notes = models.CharField(max_length=250, blank=True)

    class Meta:
        verbose_name = "وردية"
        verbose_name_plural = "الورديات"
        ordering = ["-opened_at"]

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.number:
            self.number = f"SH-{self.opened_at.year}-{self.pk:04d}"
            super().save(update_fields=["number"])

    def cash_sales(self):
        rows = self.sales.filter(status__in=["completed", "returned"], payment_method="cash")
        return sum((s.total for s in rows), Decimal("0"))

    def cash_refunds(self):
        rows = SaleReturn.objects.filter(sale__shift=self, refund_method="cash")
        return sum((r.total for r in rows), Decimal("0"))

    def __str__(self):
        return self.number


class Sale(models.Model):
    class Payment(models.TextChoices):
        CASH = "cash", "نقدي"
        CARD = "card", "فيزا / كارت"
        WALLET = "wallet", "محفظة إلكترونية"
        INSURANCE = "insurance", "تأمين"

    class Status(models.TextChoices):
        COMPLETED = "completed", "مكتملة"
        VOIDED = "voided", "ملغاة"
        RETURNED = "returned", "مرتجعة بالكامل"

    number = models.CharField(max_length=30, unique=True, blank=True)
    client_uuid = models.CharField(max_length=64, unique=True, null=True, blank=True)
    cashier = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL,
                                related_name="sales")
    cashier_name = models.CharField(max_length=150, blank=True)
    shift = models.ForeignKey(Shift, null=True, blank=True, on_delete=models.SET_NULL, related_name="sales")
    customer = models.ForeignKey(Customer, null=True, blank=True, on_delete=models.SET_NULL,
                                 related_name="sales")
    customer_name = models.CharField(max_length=150, blank=True)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    discount_type = models.CharField(max_length=10, default="amount")
    discount_value = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    discount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    tax = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    paid = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    change = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    payment_method = models.CharField(max_length=20, choices=Payment.choices, default=Payment.CASH)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.COMPLETED, db_index=True)
    has_prescription = models.BooleanField(default=False)
    prescription_doctor = models.CharField(max_length=150, blank=True)
    prescription_patient = models.CharField(max_length=150, blank=True)
    prescription_no = models.CharField(max_length=60, blank=True)
    notes = models.CharField(max_length=250, blank=True)
    returned_total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    voided_at = models.DateTimeField(null=True, blank=True)
    voided_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                  on_delete=models.SET_NULL, related_name="voided_sales")
    void_reason = models.CharField(max_length=250, blank=True)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        verbose_name = "فاتورة بيع"
        verbose_name_plural = "فواتير البيع"
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["created_at", "status"])]

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.number:
            self.number = f"INV-{self.created_at.year}-{self.pk:05d}"
            super().save(update_fields=["number"])

    @property
    def net_total(self):
        return money(self.total) - money(self.returned_total)

    @property
    def items_count(self):
        return sum(item.quantity for item in self.items.all())

    def __str__(self):
        return self.number


class SaleItem(models.Model):
    sale = models.ForeignKey(Sale, related_name="items", on_delete=models.CASCADE)
    medicine = models.ForeignKey(Medicine, null=True, on_delete=models.SET_NULL, related_name="sale_items")
    name = models.CharField(max_length=200)
    barcode = models.CharField(max_length=64, blank=True)
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    discount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    line_total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    returned_quantity = models.PositiveIntegerField(default=0)
    requires_prescription = models.BooleanField(default=False)

    class Meta:
        verbose_name = "بند فاتورة"
        verbose_name_plural = "بنود الفاتورة"

    @property
    def remaining_quantity(self):
        return self.quantity - self.returned_quantity


class SaleAllocation(models.Model):
    """Which lot each unit came from, so a return puts stock back where it came from."""

    sale_item = models.ForeignKey(SaleItem, related_name="allocations", on_delete=models.CASCADE)
    batch = models.ForeignKey("catalog.Batch", null=True, on_delete=models.SET_NULL, related_name="allocations")
    quantity = models.PositiveIntegerField()
    returned_quantity = models.PositiveIntegerField(default=0)
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)


class SaleReturn(models.Model):
    number = models.CharField(max_length=30, unique=True, blank=True)
    sale = models.ForeignKey(Sale, related_name="returns", on_delete=models.CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    reason = models.CharField(max_length=250, blank=True)
    refund_method = models.CharField(max_length=20, default="cash")
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        verbose_name = "مرتجع"
        verbose_name_plural = "المرتجعات"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.number:
            self.number = f"RET-{self.created_at.year}-{self.pk:05d}"
            super().save(update_fields=["number"])


class SaleReturnItem(models.Model):
    sale_return = models.ForeignKey(SaleReturn, related_name="items", on_delete=models.CASCADE)
    sale_item = models.ForeignKey(SaleItem, related_name="return_items", on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
