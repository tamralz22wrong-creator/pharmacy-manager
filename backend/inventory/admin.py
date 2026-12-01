from django.contrib import admin
from . import models
for m in (models.Supplier, models.Customer, models.Medicine, models.Sale, models.SaleItem, models.Purchase, models.PurchaseItem):
    admin.site.register(m)
