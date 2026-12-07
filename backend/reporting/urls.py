from django.urls import path

from . import views

urlpatterns = [
    path("reports/dashboard/", views.dashboard),
    path("reports/sales/", views.sales_report),
    path("reports/products/", views.products_report),
    path("reports/expiry/", views.expiry_report),
    path("reports/stock/", views.stock_report),
    path("reports/suppliers/", views.suppliers_report),
    path("reports/cashiers/", views.cashiers_report),
    path("reports/audit/", views.audit_report),
]
