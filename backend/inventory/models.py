from decimal import Decimal
from django.conf import settings
from django.db import models


class Supplier(models.Model):
    name = models.CharField(max_length=150)
    phone = models.CharField(max_length=40, blank=True)
    address = models.CharField(max_length=250, blank=True)
    def __str__(self): return self.name


class Customer(models.Model):
    name = models.CharField(max_length=150)
    phone = models.CharField(max_length=40, blank=True)
    notes = models.CharField(max_length=250, blank=True)
    def __str__(self): return self.name


class Medicine(models.Model):
    name = models.CharField(max_length=200)
    generic_name = models.CharField(max_length=200, blank=True)
    barcode = models.CharField(max_length=64, blank=True, db_index=True)
    category = models.CharField(max_length=100, blank=True)
    supplier = models.ForeignKey(Supplier, null=True, blank=True, on_delete=models.SET_NULL, related_name="medicines")
    cost_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    sell_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    quantity = models.IntegerField(default=0)
    min_quantity = models.IntegerField(default=5)
    expiry_date = models.DateField(null=True, blank=True)
    requires_prescription = models.BooleanField(default=False)
    class Meta: ordering = ["name"]
    def __str__(self): return self.name


class Sale(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    cashier = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    customer = models.ForeignKey(Customer, null=True, blank=True, on_delete=models.SET_NULL)
    discount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    payment_method = models.CharField(max_length=20, default="cash")
    class Meta: ordering = ["-created_at"]


class SaleItem(models.Model):
    sale = models.ForeignKey(Sale, related_name="items", on_delete=models.CASCADE)
    medicine = models.ForeignKey(Medicine, null=True, on_delete=models.SET_NULL)
    name = models.CharField(max_length=200)
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    @property
    def line_total(self): return self.unit_price * self.quantity


class Purchase(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    supplier = models.ForeignKey(Supplier, null=True, blank=True, on_delete=models.SET_NULL)
    invoice_no = models.CharField(max_length=60, blank=True)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    class Meta: ordering = ["-created_at"]


class PurchaseItem(models.Model):
    purchase = models.ForeignKey(Purchase, related_name="items", on_delete=models.CASCADE)
    medicine = models.ForeignKey(Medicine, null=True, on_delete=models.SET_NULL)
    name = models.CharField(max_length=200)
    quantity = models.PositiveIntegerField()
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2)
    expiry_date = models.DateField(null=True, blank=True)
