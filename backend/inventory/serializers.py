from decimal import Decimal
from django.db import transaction
from rest_framework import serializers
from .models import *


class SupplierSerializer(serializers.ModelSerializer):
    class Meta: model = Supplier; fields = "__all__"


class CustomerSerializer(serializers.ModelSerializer):
    class Meta: model = Customer; fields = "__all__"


class MedicineSerializer(serializers.ModelSerializer):
    supplier_name = serializers.CharField(source="supplier.name", read_only=True, default="")
    class Meta: model = Medicine; fields = "__all__"
    def validate(self, d):
        if d.get("sell_price", 0) < 0 or d.get("cost_price", 0) < 0 or d.get("quantity", 0) < 0:
            raise serializers.ValidationError("Prices and quantity cannot be negative.")
        return d


class SaleItemSerializer(serializers.ModelSerializer):
    line_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    class Meta:
        model = SaleItem
        fields = ["id", "medicine", "name", "quantity", "unit_price", "line_total"]
        read_only_fields = ["name", "unit_price"]


class SaleSerializer(serializers.ModelSerializer):
    items = SaleItemSerializer(many=True)
    customer_name = serializers.CharField(source="customer.name", read_only=True, default="")
    cashier_name = serializers.CharField(source="cashier.username", read_only=True, default="")
    class Meta:
        model = Sale
        fields = ["id", "created_at", "customer", "customer_name", "cashier_name", "discount", "total", "payment_method", "items"]
        read_only_fields = ["total"]

    @transaction.atomic
    def create(self, v):
        items = v.pop("items")
        if not items: raise serializers.ValidationError("Cart is empty.")
        sale = Sale.objects.create(cashier=self.context["request"].user, **v)
        total = Decimal("0")
        for it in items:
            m = Medicine.objects.select_for_update().get(pk=it["medicine"].pk)
            q = it["quantity"]
            if q <= 0: raise serializers.ValidationError("Quantity must be positive.")
            if m.quantity < q:
                raise serializers.ValidationError(f"Not enough stock for {m.name} (available {m.quantity}).")
            m.quantity -= q; m.save(update_fields=["quantity"])
            SaleItem.objects.create(sale=sale, medicine=m, name=m.name, quantity=q, unit_price=m.sell_price, unit_cost=m.cost_price)
            total += m.sell_price * q
        sale.total = max(Decimal("0"), total - sale.discount); sale.save(update_fields=["total"])
        return sale


class PurchaseItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = PurchaseItem
        fields = ["id", "medicine", "name", "quantity", "unit_cost", "expiry_date"]
        read_only_fields = ["name"]


class PurchaseSerializer(serializers.ModelSerializer):
    items = PurchaseItemSerializer(many=True)
    supplier_name = serializers.CharField(source="supplier.name", read_only=True, default="")
    class Meta:
        model = Purchase
        fields = ["id", "created_at", "supplier", "supplier_name", "invoice_no", "total", "items"]
        read_only_fields = ["total"]

    @transaction.atomic
    def create(self, v):
        items = v.pop("items")
        if not items: raise serializers.ValidationError("No items.")
        p = Purchase.objects.create(**v); total = Decimal("0")
        for it in items:
            m = Medicine.objects.select_for_update().get(pk=it["medicine"].pk)
            m.quantity += it["quantity"]; m.cost_price = it["unit_cost"]
            if it.get("expiry_date"): m.expiry_date = it["expiry_date"]
            m.save()
            PurchaseItem.objects.create(purchase=p, medicine=m, name=m.name, **{k: it[k] for k in ("quantity", "unit_cost")},
                                        expiry_date=it.get("expiry_date"))
            total += it["unit_cost"] * it["quantity"]
        p.total = total; p.save(update_fields=["total"])
        return p
