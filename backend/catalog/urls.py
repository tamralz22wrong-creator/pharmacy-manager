from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("medicines", views.MedicineViewSet, basename="medicine")
router.register("categories", views.CategoryViewSet, basename="category")
router.register("suppliers", views.SupplierViewSet, basename="supplier")
router.register("customers", views.CustomerViewSet, basename="customer")
router.register("purchases", views.PurchaseViewSet, basename="purchase")

urlpatterns = [
    path("settings/", views.settings_view),
    path("medicines/lookup/", views.medicine_lookup),
    path("stock/movements/", views.stock_movements),
    path("", include(router.urls)),
]
