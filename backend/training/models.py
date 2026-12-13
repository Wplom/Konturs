from django.conf import settings
from django.db import models


class TrainingMode(models.TextChoices):
    REGION_NAME = "name", "По названию региона"
    REGION_FLAG = "flag", "По флагу"
    REGION_CAPITAL = "capital", "По административному центру"
    LOCAL_CITIES = "cities", "По населённым пунктам региона"
    LOCAL_DISTRICTS = "districts", "По районам региона"


class TrainingResult(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="training_results",
    )
    mode = models.CharField(max_length=12, choices=TrainingMode.choices)
    region_id = models.SlugField(max_length=50, blank=True, default="")
    total = models.PositiveSmallIntegerField()
    first_try_count = models.PositiveSmallIntegerField()
    finished_at = models.DateTimeField(auto_now_add=True)
    submission_id = models.UUIDField(null=True, blank=True, editable=False)

    class Meta:
        ordering = ["-finished_at", "-pk"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "submission_id"],
                name="training_result_unique_submission",
            ),
            models.CheckConstraint(
                condition=models.Q(total__gt=0, first_try_count__lte=models.F("total")),
                name="training_result_valid_score",
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(
                        mode__in=[
                            TrainingMode.REGION_NAME,
                            TrainingMode.REGION_FLAG,
                            TrainingMode.REGION_CAPITAL,
                        ],
                        region_id="",
                    )
                    | (
                        models.Q(
                            mode__in=[TrainingMode.LOCAL_CITIES, TrainingMode.LOCAL_DISTRICTS],
                        )
                        & ~models.Q(region_id="")
                    )
                ),
                name="training_result_valid_region_scope",
            ),
        ]
