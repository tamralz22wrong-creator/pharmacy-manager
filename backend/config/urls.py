from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.static import serve

from ops.views import SpaView

urlpatterns = [
    path("api/", include("accounts.urls")),
    path("api/", include("catalog.urls")),
    path("api/", include("sales.urls")),
    path("api/", include("reporting.urls")),
    path("api/", include("ops.urls")),
    path("django-admin/", admin.site.urls),
]

if settings.FRONTEND_DIST.exists():
    urlpatterns += [
        re_path(r"^assets/(?P<path>.*)$", serve, {"document_root": settings.FRONTEND_DIST / "assets"}),
        re_path(r"^fonts/(?P<path>.*)$", serve, {"document_root": settings.FRONTEND_DIST / "fonts"}),
    ]

urlpatterns += [re_path(r"^(?!api/|django-admin/|static/|assets/|fonts/).*$", SpaView.as_view())]
