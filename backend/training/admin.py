from django.contrib import admin

from .models import TrainingResult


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