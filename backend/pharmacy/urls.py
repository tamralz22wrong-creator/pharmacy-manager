from django.conf import settings
from django.contrib import admin
from django.http import FileResponse, Http404
from django.urls import include, path, re_path
from django.views.static import serve

def spa(request, *a, **k):
    index = settings.FRONTEND_DIST / "index.html"
    if not index.exists():
        raise Http404("Frontend not built. Run: cd frontend && npm install && npm run build")
    return FileResponse(open(index, "rb"), content_type="text/html")

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("inventory.urls")),
    re_path(r"^assets/(?P<path>.*)$", serve, {"document_root": settings.FRONTEND_DIST / "assets"}),
    re_path(r"^(?!api/|admin/|static/).*$", spa),
]
