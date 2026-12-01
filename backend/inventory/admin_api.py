import csv, datetime, io, os, sqlite3, tempfile
from django.conf import settings
from django.contrib.auth.models import User
from django.db import connection
from django.http import FileResponse, HttpResponse
from rest_framework import serializers, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from .models import Medicine, Sale
from .permissions import PharmacistOnly, role_of

BACKUP_DIR = settings.BASE_DIR / "backups"


class UserSerializer(serializers.ModelSerializer):
    role = serializers.ChoiceField(choices=["pharmacist", "cashier"])
    password = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ["id", "username", "password", "role"]

    def to_representation(self, u):
        return {"id": u.id, "username": u.username, "role": role_of(u)}

    def validate_username(self, v):
        qs = User.objects.filter(username__iexact=v)
        if self.instance: qs = qs.exclude(pk=self.instance.pk)
        if qs.exists(): raise serializers.ValidationError("Username already exists.")
        return v

    def create(self, v):
        role = v.pop("role"); pw = v.pop("password", "")
        if not pw: raise serializers.ValidationError({"password": "Password is required."})
        return User.objects.create_user(is_staff=(role == "pharmacist"), password=pw, **v)

    def update(self, u, v):
        role = v.get("role"); pw = v.get("password")
        if role and u.pk != self.context["request"].user.pk: u.is_staff = role == "pharmacist"
        if pw: u.set_password(pw)
        u.save(); return u


class UserViewSet(viewsets.ModelViewSet):
    permission_classes = [PharmacistOnly]
    serializer_class = UserSerializer
    queryset = User.objects.all().order_by("username")

    def perform_destroy(self, u):
        if u.pk == self.request.user.pk:
            raise serializers.ValidationError("You cannot delete your own account.")
        if role_of(u) == "pharmacist" and not User.objects.filter(is_staff=True).exclude(pk=u.pk).exists():
            raise serializers.ValidationError("At least one pharmacist is required.")
        u.delete()


def make_backup(prefix="auto", keep=14):
    """Consistent copy of the SQLite database (safe while the app is running)."""
    BACKUP_DIR.mkdir(exist_ok=True)
    name = f"{prefix}-{datetime.datetime.now():%Y%m%d-%H%M%S}.sqlite3"
    dest = BACKUP_DIR / name
    src = sqlite3.connect(str(settings.DATABASES["default"]["NAME"])); dst = sqlite3.connect(str(dest))
    with dst: src.backup(dst)
    src.close(); dst.close()
    old = sorted(BACKUP_DIR.glob(f"{prefix}-*.sqlite3"))
    for f in old[:-keep]: f.unlink()
    return dest


@api_view(["GET"])
@permission_classes([PharmacistOnly])
def backup(request):
    p = make_backup("manual", keep=30)
    return FileResponse(open(p, "rb"), as_attachment=True, filename=p.name)


@api_view(["GET"])
@permission_classes([PharmacistOnly])
def backup_info(request):
    files = sorted(BACKUP_DIR.glob("*.sqlite3"), reverse=True) if BACKUP_DIR.exists() else []
    return Response({"files": [{"name": f.name, "size": f.stat().st_size} for f in files[:10]]})


def _csv(rows, header, filename):
    buf = io.StringIO(); w = csv.writer(buf); w.writerow(header); w.writerows(rows)
    # utf-8 with BOM so Excel on Windows shows Arabic correctly
    r = HttpResponse("\ufeff" + buf.getvalue(), content_type="text/csv; charset=utf-8")
    r["Content-Disposition"] = f'attachment; filename="{filename}"'; return r


@api_view(["GET"])
@permission_classes([PharmacistOnly])
def export_medicines(request):
    rows = [(m.name, m.generic_name, m.barcode, m.category, m.supplier.name if m.supplier else "", m.cost_price, m.sell_price,
             m.quantity, m.min_quantity, m.expiry_date or "", "Rx" if m.requires_prescription else "")
            for m in Medicine.objects.select_related("supplier")]
    return _csv(rows, ["name", "generic", "barcode", "category", "supplier", "cost", "price", "qty", "min_qty", "expiry", "rx"], "medicines.csv")


@api_view(["GET"])
@permission_classes([PharmacistOnly])
def export_sales(request):
    rows = [(s.id, s.created_at.astimezone().strftime("%Y-%m-%d %H:%M"), s.customer.name if s.customer else "",
             s.cashier.username if s.cashier else "", s.payment_method, s.discount, s.total,
             "; ".join(f"{i.name} x{i.quantity}" for i in s.items.all()))
            for s in Sale.objects.select_related("customer", "cashier").prefetch_related("items")]
    return _csv(rows, ["id", "time", "customer", "cashier", "payment", "discount", "total", "items"], "sales.csv")
