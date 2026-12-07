from django.contrib import admin

from .models import Sale, SaleAllocation, SaleItem, SaleReturn, SaleReturnItem, Shift

admin.site.register([Sale, SaleItem, SaleAllocation, SaleReturn, SaleReturnItem, Shift])
