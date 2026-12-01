from rest_framework.permissions import BasePermission, SAFE_METHODS


def role_of(user):
    """pharmacist = staff flag (full access); anyone else is a cashier."""
    return "pharmacist" if (user.is_staff or user.is_superuser) else "cashier"


class PharmacistOnly(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and role_of(request.user) == "pharmacist")


class PharmacistWriteOnly(BasePermission):
    """Everyone signed in can read; only pharmacists can change."""
    def has_permission(self, request, view):
        u = request.user
        if not (u and u.is_authenticated): return False
        return request.method in SAFE_METHODS or role_of(u) == "pharmacist"


class CashierCanAddEdit(BasePermission):
    """Cashiers can read, add and edit customers; only pharmacists delete."""
    def has_permission(self, request, view):
        u = request.user
        if not (u and u.is_authenticated): return False
        return request.method != "DELETE" or role_of(u) == "pharmacist"
