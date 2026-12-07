from django.urls import path

from . import views

urlpatterns = [
    path("health/", views.health),
    path("backup/info/", views.backup_info),
    path("backup/run/", views.backup_run),
    path("backup/download/", views.backup_download),
    path("backup/restore/", views.backup_restore),
    path("export/medicines/", views.export_medicines),
    path("export/sales/", views.export_sales),
    path("export/customers/", views.export_customers),
    path("export/expiry/", views.export_expiry),
]
