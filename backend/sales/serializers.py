from rest_framework import serializers

from catalog.models import PharmacySettings

from .models import Sale, SaleAllocation, SaleItem, SaleReturn, SaleReturnItem, Shift


class SaleAllocationSerializer(serializers.ModelSerializer):
    batch_no = serializers.CharField(source="batch.batch_no", read_only=True, default="")
    expiry_date = serializers.DateField(source="batch.expiry_date", read_only=True, default=None)

    class Meta:
        model = SaleAllocation
        fields = ["id", "batch", "batch_no", "expiry_date", "quantity", "returned_quantity", "unit_cost"]


class SaleItemSerializer(serializers.ModelSerializer):
    allocations = SaleAllocationSerializer(many=True, read_only=True)
    remaining_quantity = serializers.IntegerField(read_only=True)

    class Meta:
        model = SaleItem
        fields = ["id", "medicine", "name", "barcode", "quantity", "unit_price", "unit_cost",
                  "discount", "line_total", "returned_quantity", "remaining_quantity",
                  "requires_prescription", "allocations"]


class SaleReturnSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.display_name", read_only=True, default="")
    items = serializers.SerializerMethodField()

    class Meta:
        model = SaleReturn
        fields = ["id", "number", "reason", "refund_method", "total", "user_name",
                  "created_at", "items"]

    def get_items(self, obj):
        return [{"name": row.sale_item.name, "quantity": row.quantity, "amount": str(row.amount)}
                for row in obj.items.select_related("sale_item")]


class SaleSerializer(serializers.ModelSerializer):
    items = SaleItemSerializer(many=True, read_only=True)
    returns = SaleReturnSerializer(many=True, read_only=True)
    net_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    items_count = serializers.IntegerField(read_only=True)
    payment_display = serializers.CharField(source="get_payment_method_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Sale
        fields = ["id", "number", "created_at", "cashier", "cashier_name", "shift", "customer",
                  "customer_name", "subtotal", "discount_type", "discount_value", "discount",
                  "tax_rate", "tax", "total", "paid", "change", "payment_method", "payment_display",
                  "status", "status_display", "has_prescription", "prescription_doctor",
                  "prescription_patient", "prescription_no", "notes", "returned_total",
                  "net_total", "items_count", "items", "returns", "voided_at", "void_reason"]


class ShiftSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.display_name", read_only=True)
    sales_count = serializers.SerializerMethodField()
    sales_total = serializers.SerializerMethodField()
    refunds_total = serializers.SerializerMethodField()
    is_open = serializers.SerializerMethodField()

    class Meta:
        model = Shift
        fields = ["id", "number", "user", "user_name", "opened_at", "opening_float", "closed_at",
                  "counted_cash", "expected_cash", "difference", "status", "notes",
                  "sales_count", "sales_total", "refunds_total", "is_open"]

    def get_sales_count(self, obj):
        return obj.sales.exclude(status="voided").count()

    def get_sales_total(self, obj):
        return str(sum((s.total for s in obj.sales.exclude(status="voided")), 0))

    def get_refunds_total(self, obj):
        return str(obj.cash_refunds())

    def get_is_open(self, obj):
        return obj.status == Shift.Status.OPEN
