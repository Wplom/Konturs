from io import StringIO

from django.contrib import admin, messages
from django.contrib.admin.utils import quote, unquote
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import GroupAdmin, UserAdmin
from django.contrib.auth.models import Group, Permission
from django.core.exceptions import PermissionDenied
from django.core.management import call_command
from django.core.management.base import CommandError
from django.http import Http404
from django.shortcuts import redirect
from django.template.response import TemplateResponse
from django.urls import path, reverse
from django.utils.decorators import method_decorator
from django.views.decorators.http import require_http_methods

from .forms import LocalMapImportForm, PermissionChoiceField
from .models import LocalMapData, Region, RegionAssociations, TrainingResult


admin.site.site_header = "Контуры · администрирование"
admin.site.site_title = "Контуры · администрирование"
admin.site.index_title = "Панель управления"


class PermissionAdminMixin:
    def formfield_for_manytomany(self, db_field, request, **kwargs):
        if db_field.remote_field.model is Permission:
            kwargs["form_class"] = PermissionChoiceField
            queryset = kwargs.get("queryset", Permission.objects)
            kwargs["queryset"] = queryset.select_related("content_type")
        return super().formfield_for_manytomany(db_field, request, **kwargs)


User = get_user_model()
admin.site.unregister(User)
admin.site.unregister(Group)


@admin.register(User)
class KonturyUserAdmin(PermissionAdminMixin, UserAdmin):
    pass


@admin.register(Group)
class KonturyGroupAdmin(PermissionAdminMixin, GroupAdmin):
    pass


class RegionAssociationsInline(admin.StackedInline):
    model = RegionAssociations
    max_num = 1


@admin.register(Region)
class RegionAdmin(admin.ModelAdmin):
    list_display = ("name", "id", "capital")
    search_fields = ("name", "id", "capital")
    inlines = [RegionAssociationsInline]
    change_form_template = "admin/training/region/change_form.html"

    def get_urls(self):
        return [
            path(
                "<path:object_id>/import-local-map/",
                self.admin_site.admin_view(self.import_local_map),
                name="training_region_import_local_map",
            ),
            *super().get_urls(),
        ]

    def get_readonly_fields(self, request, obj=None):
        return ("id",) if obj else ()

    def has_local_map_import_permission(self, request):
        return (
            self.has_view_permission(request)
            and request.user.has_perm("training.change_localmapdata")
        )

    def change_view(self, request, object_id, form_url="", extra_context=None):
        extra_context = {
            **(extra_context or {}),
            "can_import_local_map": self.has_local_map_import_permission(request),
        }
        return super().change_view(request, object_id, form_url, extra_context)

    @method_decorator(require_http_methods(["GET", "POST"]))
    def import_local_map(self, request, object_id):
        if not self.has_local_map_import_permission(request):
            raise PermissionDenied

        region = self.get_object(request, unquote(object_id))
        if region is None:
            raise Http404
        if not self.has_view_permission(request, region):
            raise PermissionDenied

        region_url = reverse("admin:training_region_change", args=[quote(region.pk)])
        form = LocalMapImportForm(request.POST if request.method == "POST" else None)
        if form.is_valid():
            output = StringIO()
            options = form.cleaned_data.copy()
            osm_id = options.pop("osm_id")
            try:
                call_command("sync_local_map", region.pk, osm_id, stdout=output, **options)
            except CommandError as error:
                form.add_error(None, str(error))
            else:
                result = output.getvalue().strip()
                self.log_change(request, region, result)
                self.message_user(request, result, messages.SUCCESS)
                return redirect(region_url)

        request.current_app = self.admin_site.name
        return TemplateResponse(request, "admin/training/region/import_local_map.html", {
            **self.admin_site.each_context(request),
            "title": f"Импорт локальной карты — {region.name}",
            "opts": self.opts,
            "region": region,
            "region_url": region_url,
            "has_stored_map": LocalMapData.objects.filter(pk=region.pk).exists(),
            "form": form,
        })


@admin.register(TrainingResult)
class TrainingResultAdmin(admin.ModelAdmin):
    list_display = (
        "user",
        "mode",
        "region_id",
        "total",
        "first_try_count",
        "finished_at",
    )
    list_filter = ("mode",)
    search_fields = ("user__username", "region_id")
