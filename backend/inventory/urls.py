from django.urls import include, path
from rest_framework.routers import DefaultRouter
from . import views
r = DefaultRouter()
r.register("medicines", views.MedicineViewSet, basename="medicine")
r.register("suppliers", views.SupplierViewSet)
r.register("customers", views.CustomerViewSet)
r.register("sales", views.SaleViewSet, basename="sale")
r.register("purchases", views.PurchaseViewSet, basename="purchase")
urlpatterns = [
    path("auth/login/", views.login), path("auth/me/", views.me),
    path("dashboard/", views.dashboard), path("report/", views.report),
    path("", include(r.urls)),
]
