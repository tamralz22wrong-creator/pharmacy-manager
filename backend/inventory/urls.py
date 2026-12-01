from django.urls import include, path
from rest_framework.routers import DefaultRouter
from . import views, admin_api
r = DefaultRouter()
r.register("medicines", views.MedicineViewSet, basename="medicine")
r.register("suppliers", views.SupplierViewSet)
r.register("customers", views.CustomerViewSet)
r.register("sales", views.SaleViewSet, basename="sale")
r.register("purchases", views.PurchaseViewSet, basename="purchase")
r.register("users", admin_api.UserViewSet, basename="user")
urlpatterns = [
    path("auth/login/", views.login), path("auth/me/", views.me),
    path("dashboard/", views.dashboard), path("report/", views.report),
    path("backup/", admin_api.backup), path("backup/info/", admin_api.backup_info),
    path("export/medicines/", admin_api.export_medicines), path("export/sales/", admin_api.export_sales),
    path("", include(r.urls)),
]
