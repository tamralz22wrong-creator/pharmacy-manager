from rest_framework import serializers

from .models import (Batch, Category, Customer, Medicine, PharmacySettings,
                     Purchase, PurchaseItem, StockMovement, Supplier)


class PharmacySettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = PharmacySettings
        fields = ["name_ar", "name_en", "phone", "address", "tax_number", "currency",
                  "receipt_footer_ar", "receipt_footer_en", "expiry_warn_days",
                  "low_stock_default", "enforce_prescription", "require_shift",
                  "vat_rate", "receipt_width_mm", "low_stock_alerts", "expiry_alerts",
                  "updated_at"]
        read_only_fields = ["updated_at"]


class CategorySerializer(serializers.ModelSerializer):
    medicines_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Category
        fields = ["id", "name", "medicines_count"]


class SupplierSerializer(serializers.ModelSerializer):
    purchases_total = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True, default=0)
    balance = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True, default=0)
    medicines_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Supplier
        fields = ["id", "name", "phone", "contact_person", "address", "notes", "is_active",
                  "purchases_total", "balance", "medicines_count", "created_at"]


class CustomerSerializer(serializers.ModelSerializer):
    visits = serializers.IntegerField(read_only=True, default=0)
    spent = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True, default=0)
    last_visit = serializers.DateTimeField(read_only=True, default=None)

    class Meta:
        model = Customer
        fields = ["id", "name", "phone", "address", "notes", "visits", "spent",
                  "last_visit", "created_at"]


class BatchSerializer(serializers.ModelSerializer):
    is_expired = serializers.BooleanField(read_only=True)
    days_to_expiry = serializers.SerializerMethodField()

    class Meta:
        model = Batch
        fields = ["id", "medicine", "batch_no", "expiry_date", "quantity", "cost_price",
                  "supplier", "is_expired", "days_to_expiry", "received_at"]

    def get_days_to_expiry(self, obj):
        import datetime
        from django.utils import timezone
        if not obj.expiry_date:
            return None
        return (obj.expiry_date - timezone.localdate()).days


class MedicineSerializer(serializers.ModelSerializer):
    stock = serializers.IntegerField(read_only=True)
    nearest_expiry = serializers.DateField(read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True, default="")
    supplier_name = serializers.CharField(source="default_supplier.name", read_only=True, default="")
    stock_status = serializers.SerializerMethodField()
    expired_quantity = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Medicine
        fields = ["id", "name", "name_en", "generic_name", "barcode", "category", "category_name",
                  "default_supplier", "supplier_name", "form", "strength", "pack_size", "unit",
                  "cost_price", "sell_price", "reorder_level", "requires_prescription",
                  "is_active", "notes", "stock", "nearest_expiry", "stock_status",
                  "expired_quantity", "created_at", "updated_at"]

    def get_stock_status(self, obj):
        from django.utils import timezone
        from .models import PharmacySettings
        stock = obj.stock
        if stock <= 0:
            return "out"
        if stock <= obj.reorder_level:
            return "low"
        warn_days = PharmacySettings.load().expiry_warn_days
        expiry = obj.nearest_expiry
        if expiry and expiry < timezone.localdate():
            return "expired"
        if expiry and (expiry - timezone.localdate()).days <= warn_days:
            return "expiring"
        return "ok"

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        from .permissions import can_see_cost
        if request and not can_see_cost(request.user):
            data.pop("cost_price", None)
        return data


class MedicineWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Medicine
        fields = ["id", "name", "name_en", "generic_name", "barcode", "category",
                  "default_supplier", "form", "strength", "pack_size", "unit", "cost_price",
                  "sell_price", "reorder_level", "requires_prescription", "is_active", "notes"]

    def validate_sell_price(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError("سعر البيع لا يكون سالباً.")
        return value


class StockMovementSerializer(serializers.ModelSerializer):
    medicine_name = serializers.CharField(source="medicine.name", read_only=True)
    user_name = serializers.CharField(source="user.display_name", read_only=True, default="")
    batch_no = serializers.CharField(source="batch.batch_no", read_only=True, default="")
    kind_display = serializers.CharField(source="get_kind_display", read_only=True)

    class Meta:
        model = StockMovement
        fields = ["id", "medicine", "medicine_name", "batch", "batch_no", "kind", "kind_display",
                  "quantity", "unit_cost", "reference_type", "reference_id", "note",
                  "user", "user_name", "created_at"]


class PurchaseItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = PurchaseItem
        fields = ["id", "medicine", "name", "batch_no", "expiry_date", "quantity",
                  "unit_cost", "line_total"]


class PurchaseSerializer(serializers.ModelSerializer):
    items = PurchaseItemSerializer(many=True, read_only=True)
    supplier_name = serializers.CharField(source="supplier.name", read_only=True, default="")
    balance = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    created_by_name = serializers.CharField(source="created_by.display_name", read_only=True, default="")
    items_count = serializers.IntegerField(source="items.count", read_only=True)

    class Meta:
        model = Purchase
        fields = ["id", "number", "supplier", "supplier_name", "invoice_no", "purchase_date",
                  "subtotal", "discount", "total", "paid", "balance", "notes",
                  "created_by", "created_by_name", "created_at", "items", "items_count"]
