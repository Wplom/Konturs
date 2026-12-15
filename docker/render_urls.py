from django.conf import settings
from django.http import FileResponse
from django.urls import re_path
from django.views.decorators.http import require_safe

from .urls import urlpatterns as django_urlpatterns


@require_safe
def react_app(request):
    return FileResponse(
        (settings.WHITENOISE_ROOT / "index.html").open("rb"),
        content_type="text/html; charset=utf-8",
    )


urlpatterns = [
    *django_urlpatterns,
    re_path(r"^(?!(?:api|admin|static|assets|flags|maps|data)(?:/|$)).*$", react_app),
]