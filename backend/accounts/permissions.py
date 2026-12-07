"""Server-side role permissions.

The frontend builds its navigation from the same list, so a cashier never sees a
screen the server would refuse. Every API view names the permission it needs.
"""
from rest_framework.permissions import SAFE_METHODS, BasePermission

PHARMACIST_PERMISSIONS = {
    "dashboard.view",
    "pos.sell",
    "sales.view_all",
    "sales.view_own",
    "sales.void",
    "sales.return",
    "catalog.view",
    "catalog.cost",
    "catalog.manage",
    "stock.adjust",
    "purchases.manage",
    "suppliers.manage",
    "customers.manage",
    "reports.view",
    "users.manage",
    "settings.manage",
    "backup.manage",
    "audit.view",
    "shift.manage",
    "shift.self",
}

CASHIER_PERMISSIONS = {
    "dashboard.view",
    "pos.sell",
    "sales.view_own",
    "catalog.view",
    "customers.manage",
    "shift.self",
}

ROLE_PERMISSIONS = {
    "pharmacist": PHARMACIST_PERMISSIONS,
    "cashier": CASHIER_PERMISSIONS,
}


def permissions_for(user):
    if not user or not user.is_authenticated:
        return set()
    if user.is_superuser or getattr(user, "role", "") == "pharmacist":
        return set(PHARMACIST_PERMISSIONS)
    return set(CASHIER_PERMISSIONS)


def has_perm(user, perm):
    return perm in permissions_for(user)


class HasPermission(BasePermission):
    """``permission_classes = [HasPermission.of("reports.view")]``"""

    perm = None

    @classmethod
    def of(cls, perm):
        return type(f"HasPermission_{perm.replace('.', '_')}", (cls,), {"perm": perm})

    def has_permission(self, request, view):
        return has_perm(request.user, self.perm)


class ReadOnlyOrPermission(BasePermission):
    """Anyone signed in may read; writes need the given permission."""

    perm = None

    @classmethod
    def of(cls, perm):
        return type(f"ReadOnlyOr_{perm.replace('.', '_')}", (cls,), {"perm": perm})

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in SAFE_METHODS:
            return has_perm(request.user, "catalog.view") or has_perm(request.user, self.perm)
        return has_perm(request.user, self.perm)
