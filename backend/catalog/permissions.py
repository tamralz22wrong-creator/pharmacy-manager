from accounts.permissions import has_perm


def can_see_cost(user):
    """Cost prices and profit are pharmacist-only."""
    return has_perm(user, "catalog.cost")
