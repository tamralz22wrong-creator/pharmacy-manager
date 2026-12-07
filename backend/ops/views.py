from django.conf import settings
from django.db.models import F, Sum
from django.http import FileResponse, HttpResponse, JsonResponse
from django.utils import timezone
from django.views import View
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from accounts.models import log
from accounts.permissions import has_perm
from catalog.models import Batch, Customer, Medicine
from sales.models import Sale

from . import backup as backup_lib


class SpaView(View):
    """Serve the built React app for any non-API path."""

    def get(self, request, *args, **kwargs):
        index = settings.FRONTEND_DIST / "index.html"
        if not index.exists():
            return HttpResponse(
                "<html><body style='font-family:sans-serif;padding:40px'>"
                "<h1>الواجهة غير مبنية بعد / Frontend not built</h1>"
                "<p>Run <code>npm install &amp;&amp; npm run build</code> inside <code>frontend/</code>, "
                "then reload.</p></body></html>",
                status=503, content_type="text/html; charset=utf-8")
        return HttpResponse(index.read_text(encoding="utf-8"), content_type="text/html; charset=utf-8")


@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    return JsonResponse({"ok": True, "app": "pharmacy-manager", "version": settings.APP_VERSION,
                         "time": timezone.now().isoformat()})


def _is_pharmacist(user):
    return has_perm(user, "backup.manage")


@api_view(["GET"])
def backup_info(request):
    if not _is_pharmacist(request.user):
        return Response({"detail": "النسخ الاحتياطي للصيدلي فقط."}, status=403)
    return Response({"backups": backup_lib.list_backups(),
                     "backup_dir": str(settings.BACKUP_DIR),
                     "keep": settings.BACKUP_KEEP,
                     "counts": backup_lib.counts(),
                     "app_version": settings.APP_VERSION})


@api_view(["POST"])
def backup_run(request):
    if not _is_pharmacist(request.user):
        return Response({"detail": "النسخ الاحتياطي للصيدلي فقط."}, status=403)
    path, manifest = backup_lib.create_backup(label="manual")
    log(request.user, "backup.created", "backup", path.name, manifest.get("counts"))
    return Response({"ok": True, "file": path.name, "manifest": manifest})


@api_view(["GET"])
def backup_download(request):
    if not _is_pharmacist(request.user):
        return Response({"detail": "النسخ الاحتياطي للصيدلي فقط."}, status=403)
    path, manifest = backup_lib.create_backup(label="download")
    log(request.user, "backup.downloaded", "backup", path.name)
    return FileResponse(open(path, "rb"), as_attachment=True, filename=path.name,
                        content_type="application/zip")


@api_view(["POST"])
def backup_restore(request):
    if not _is_pharmacist(request.user):
        return Response({"detail": "الاستعادة للصيدلي فقط."}, status=403)
    upload = request.FILES.get("file")
    if not upload:
        return Response({"detail": "اختر ملف النسخة الاحتياطية."}, status=400)
    try:
        manifest, candidate = backup_lib.inspect_upload(upload)
    except ValueError as exc:
        return Response({"detail": str(exc)}, status=400)
    safety = backup_lib.restore_from(candidate)
    log(request.user, "backup.restored", "backup", upload.name,
        {"safety_copy": safety.name, "manifest": manifest})
    return Response({"ok": True, "safety_copy": safety.name,
                     "detail": "تم استعادة النسخة. أعد تشغيل البرنامج لتأكيد كل شيء."})


@api_view(["GET"])
def export_medicines(request):
    if not _is_pharmacist(request.user):
        return Response({"detail": "التصدير للصيدلي فقط."}, status=403)
    rows = []
    for m in Medicine.objects.annotate(stock_total=Sum("batches__quantity")).select_related("category"):
        rows.append([m.name, m.generic_name, m.barcode or "", m.category.name if m.category else "",
                     m.stock_total or 0, m.reorder_level, m.cost_price, m.sell_price,
                     "نعم" if m.requires_prescription else "لا"])
    return backup_lib.csv_response(
        rows, ["الاسم", "الاسم العلمي", "الباركود", "التصنيف", "المخزون", "حد الطلب",
               "سعر التكلفة", "سعر البيع", "روشتة"],
        f"medicines-{timezone.localdate()}.csv")


@api_view(["GET"])
def export_sales(request):
    if not _is_pharmacist(request.user):
        return Response({"detail": "التصدير للصيدلي فقط."}, status=403)
    qs = Sale.objects.all()
    if request.query_params.get("from"):
        qs = qs.filter(created_at__date__gte=request.query_params["from"])
    if request.query_params.get("to"):
        qs = qs.filter(created_at__date__lte=request.query_params["to"])
    rows = [[timezone.localtime(s.created_at).strftime("%Y-%m-%d %H:%M"), s.number,
             s.customer_name, s.cashier_name, s.subtotal, s.discount, s.tax, s.total,
             s.returned_total, s.get_payment_method_display(), s.get_status_display()]
            for s in qs.order_by("-created_at")[:5000]]
    return backup_lib.csv_response(
        rows, ["التاريخ", "رقم الفاتورة", "العميل", "الكاشير", "الإجمالي قبل الخصم",
               "الخصم", "الضريبة", "الإجمالي", "المرتجع", "طريقة الدفع", "الحالة"],
        f"sales-{timezone.localdate()}.csv")


@api_view(["GET"])
def export_customers(request):
    if not _is_pharmacist(request.user):
        return Response({"detail": "التصدير للصيدلي فقط."}, status=403)
    rows = [[c.name, c.phone, c.address, c.notes] for c in Customer.objects.all()]
    return backup_lib.csv_response(rows, ["الاسم", "الهاتف", "العنوان", "ملاحظات"],
                                   f"customers-{timezone.localdate()}.csv")


@api_view(["GET"])
def export_expiry(request):
    if not _is_pharmacist(request.user):
        return Response({"detail": "التصدير للصيدلي فقط."}, status=403)
    rows = [[b.medicine.name, b.batch_no, b.expiry_date, b.quantity, b.cost_price]
            for b in Batch.objects.select_related("medicine").filter(quantity__gt=0)
            .order_by(F("expiry_date").asc(nulls_last=True))]
    return backup_lib.csv_response(rows, ["الدواء", "التشغيلة", "الانتهاء", "الكمية", "التكلفة"],
                                   f"expiry-{timezone.localdate()}.csv")
