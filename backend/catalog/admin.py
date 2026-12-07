from django.contrib import admin

from .models import (Batch, Category, Customer, Medicine, PharmacySettings, Purchase,
                     PurchaseItem, StockMovement, Supplier)


@admin.register(Medicine)
class MedicineAdmin(admin.ModelAdmin):
    list_display = ("name", "generic_name", "barcode", "sell_price", "cost_price", "reorder_level", "is_active")
    search_fields = ("name", "name_en", "generic_name", "barcode")
    list_filter = ("form", "requires_prescription", "is_active", "category")


@admin.register(Batch)
class BatchAdmin(admin.ModelAdmin):
    list_display = ("medicine", "batch_no", "expiry_date", "quantity", "cost_price")
    search_fields = ("medicine__name", "batch_no")
    list_filter = ("expiry_date",)


admin.site.register([Category, Supplier, Customer, Purchase, PurchaseItem, StockMovement])
admin.site.register(PharmacySettings)
