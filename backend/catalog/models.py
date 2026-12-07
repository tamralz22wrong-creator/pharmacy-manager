import datetime
from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Sum
from django.utils import timezone

MONEY = Decimal("0.01")


def money(value):
    return Decimal(value or 0).quantize(MONEY)


class PharmacySettings(models.Model):
    """One row. Everything a pharmacy changes about itself lives here."""

    name_ar = models.CharField("اسم الصيدلية", max_length=150, default="صيدلية النور")
    name_en = models.CharField("Pharmacy name (English)", max_length=150, default="Al Nour Pharmacy", blank=True)
    phone = models.CharField("الهاتف", max_length=60, blank=True)
    address = models.CharField("العنوان", max_length=250, blank=True)
    tax_number = models.CharField("الرقم الضريبي", max_length=60, blank=True)
    currency = models.CharField("العملة", max_length=10, default="ج.م")
    receipt_footer_ar = models.CharField("تذييل الفاتورة", max_length=250, default="شكراً لتعاملكم معنا", blank=True)
    receipt_footer_en = models.CharField(max_length=250, blank=True, default="Thank you for your visit")
    expiry_warn_days = models.PositiveIntegerField("تنبيه الصلاحية قبل (يوم)", default=90)
    low_stock_default = models.PositiveIntegerField("حد الطلب الافتراضي", default=10)
    enforce_prescription = models.BooleanField("منع بيع أدوية الروشتة بدون بيانات", default=True)
    require_shift = models.BooleanField("إلزام فتح وردية للبيع", default=False)
    vat_rate = models.DecimalField("نسبة الضريبة %", max_digits=5, decimal_places=2, default=0)
    receipt_width_mm = models.PositiveSmallIntegerField("عرض الطابعة (مم)", default=80)
    low_stock_alerts = models.BooleanField(default=True)
    expiry_alerts = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "إعدادات الصيدلية"
        verbose_name_plural = "إعدادات الصيدلية"

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class Category(models.Model):
    name = models.CharField("التصنيف", max_length=80, unique=True)

    class Meta:
        verbose_name = "تصنيف"
        verbose_name_plural = "التصنيفات"
        ordering = ["name"]

    def __str__(self):
        return self.name


class Supplier(models.Model):
    name = models.CharField("اسم المورد", max_length=150, unique=True)
    phone = models.CharField("الهاتف", max_length=40, blank=True)
    contact_person = models.CharField("مسؤول التواصل", max_length=120, blank=True)
    address = models.CharField("العنوان", max_length=250, blank=True)
    notes = models.CharField("ملاحظات", max_length=250, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "مورد"
        verbose_name_plural = "الموردون"
        ordering = ["name"]

    def __str__(self):
        return self.name


class Customer(models.Model):
    name = models.CharField("اسم العميل", max_length=150)
    phone = models.CharField("الهاتف", max_length=40, blank=True, db_index=True)
    address = models.CharField("العنوان", max_length=250, blank=True)
    notes = models.CharField("ملاحظات", max_length=250, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "عميل"
        verbose_name_plural = "العملاء"
        ordering = ["name"]

    def __str__(self):
        return self.name


class Medicine(models.Model):
    class Form(models.TextChoices):
        TABLET = "tablet", "أقراص"
        CAPSULE = "capsule", "كبسولات"
        SYRUP = "syrup", "شراب"
        INJECTION = "injection", "حقن"
        DROPS = "drops", "قطرة"
        CREAM = "cream", "كريم / مرهم"
        SACHET = "sachet", "أكياس"
        SUPPOSITORY = "suppository", "لبوس"
        OTHER = "other", "أخرى"

    name = models.CharField("الاسم التجاري", max_length=200, db_index=True)
    name_en = models.CharField("English name", max_length=200, blank=True)
    generic_name = models.CharField("الاسم العلمي", max_length=200, blank=True, db_index=True)
    barcode = models.CharField(max_length=64, blank=True, null=True, unique=True, db_index=True)
    category = models.ForeignKey(Category, null=True, blank=True, on_delete=models.SET_NULL, related_name="medicines")
    default_supplier = models.ForeignKey(Supplier, null=True, blank=True, on_delete=models.SET_NULL, related_name="medicines")
    form = models.CharField("الشكل الدوائي", max_length=20, choices=Form.choices, default=Form.TABLET)
    strength = models.CharField("التركيز", max_length=60, blank=True)
    pack_size = models.CharField("حجم العلبة", max_length=60, blank=True)
    unit = models.CharField("الوحدة", max_length=20, default="علبة")
    cost_price = models.DecimalField("سعر التكلفة", max_digits=10, decimal_places=2, default=0)
    sell_price = models.DecimalField("سعر البيع", max_digits=10, decimal_places=2, default=0)
    reorder_level = models.PositiveIntegerField("حد الطلب", default=10)
    requires_prescription = models.BooleanField("يحتاج روشتة", default=False)
    is_active = models.BooleanField("متاح للبيع", default=True)
    notes = models.CharField("ملاحظات", max_length=250, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "دواء"
        verbose_name_plural = "الأدوية"
        ordering = ["name"]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if self.barcode == "":
            self.barcode = None
        super().save(*args, **kwargs)

    # ---- stock helpers (stock is always the sum of its batches) ----
    @property
    def stock(self):
        if hasattr(self, "stock_total"):
            return self.stock_total or 0
        return self.batches.aggregate(total=Sum("quantity"))["total"] or 0

    @property
    def nearest_expiry(self):
        if hasattr(self, "nearest_expiry_date"):
            return self.nearest_expiry_date
        return (self.batches.filter(quantity__gt=0).order_by("expiry_date")
                .values_list("expiry_date", flat=True).first())

    def sellable_batches(self, on_date=None):
        on_date = on_date or timezone.localdate()
        return (self.batches.filter(quantity__gt=0)
                .filter(models.Q(expiry_date__isnull=True) | models.Q(expiry_date__gte=on_date))
                .order_by(models.F("expiry_date").asc(nulls_last=True), "id"))


class Batch(models.Model):
    """A physical lot. Sales always leave from the lot that expires first (FEFO)."""

    medicine = models.ForeignKey(Medicine, related_name="batches", on_delete=models.CASCADE)
    batch_no = models.CharField("رقم التشغيلة", max_length=60, blank=True)
    expiry_date = models.DateField("تاريخ الانتهاء", null=True, blank=True, db_index=True)
    quantity = models.IntegerField("الكمية", default=0)
    cost_price = models.DecimalField("تكلفة الوحدة", max_digits=10, decimal_places=2, default=0)
    supplier = models.ForeignKey(Supplier, null=True, blank=True, on_delete=models.SET_NULL, related_name="batches")
    received_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "تشغيلة"
        verbose_name_plural = "التشغيلات"
        ordering = [models.F("expiry_date").asc(nulls_last=True), "id"]
        indexes = [models.Index(fields=["medicine", "expiry_date"])]

    def __str__(self):
        return f"{self.medicine_id} / {self.batch_no or '-'} / {self.expiry_date or '-'}"

    @property
    def is_expired(self):
        return bool(self.expiry_date and self.expiry_date < timezone.localdate())


class StockMovement(models.Model):
    """Every change to stock, in one ledger. Nothing changes a batch without a row here."""

    class Kind(models.TextChoices):
        PURCHASE = "purchase", "توريد"
        SALE = "sale", "بيع"
        SALE_RETURN = "sale_return", "مرتجع بيع"
        SALE_VOID = "sale_void", "إلغاء فاتورة"
        ADJUSTMENT = "adjustment", "تسوية جرد"
        EXPIRY = "expiry_writeoff", "إتلاف منتهي"

    medicine = models.ForeignKey(Medicine, related_name="movements", on_delete=models.CASCADE)
    batch = models.ForeignKey(Batch, null=True, blank=True, on_delete=models.SET_NULL, related_name="movements")
    kind = models.CharField(max_length=20, choices=Kind.choices, db_index=True)
    quantity = models.IntegerField("التغيير")  # signed: + in, - out
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    reference_type = models.CharField(max_length=30, blank=True)
    reference_id = models.CharField(max_length=40, blank=True)
    note = models.CharField(max_length=250, blank=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        verbose_name = "حركة مخزون"
        verbose_name_plural = "حركات المخزون"
        ordering = ["-created_at", "-id"]


class Purchase(models.Model):
    number = models.CharField(max_length=30, unique=True, blank=True)
    supplier = models.ForeignKey(Supplier, null=True, blank=True, on_delete=models.SET_NULL, related_name="purchases")
    invoice_no = models.CharField("رقم فاتورة المورد", max_length=60, blank=True)
    purchase_date = models.DateField("تاريخ التوريد", default=timezone.localdate)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    discount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    paid = models.DecimalField("المدفوع", max_digits=12, decimal_places=2, default=0)
    notes = models.CharField(max_length=250, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "فاتورة توريد"
        verbose_name_plural = "فواتير التوريد"
        ordering = ["-created_at", "-id"]

    @property
    def balance(self):
        return money(self.total) - money(self.paid)

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.number:
            self.number = f"PUR-{self.purchase_date.year}-{self.pk:05d}"
            super().save(update_fields=["number"])


class PurchaseItem(models.Model):
    purchase = models.ForeignKey(Purchase, related_name="items", on_delete=models.CASCADE)
    medicine = models.ForeignKey(Medicine, null=True, on_delete=models.SET_NULL, related_name="purchase_items")
    name = models.CharField(max_length=200)
    batch_no = models.CharField(max_length=60, blank=True)
    expiry_date = models.DateField(null=True, blank=True)
    quantity = models.PositiveIntegerField()
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2)
    line_total = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    class Meta:
        verbose_name = "بند توريد"
        verbose_name_plural = "بنود التوريد"
