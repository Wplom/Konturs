from django.conf import settings
from django.db import models


class TrainingMode(models.TextChoices):
    REGION_NAME = "name", "По названию региона"
    REGION_FLAG = "flag", "По флагу"
    REGION_CAPITAL = "capital", "По административному центру"
    LOCAL_CITIES = "cities", "По населённым пунктам региона"
    LOCAL_DISTRICTS = "districts", "По районам региона"


LOCAL_TEST_MODES = (TrainingMode.LOCAL_CITIES, TrainingMode.LOCAL_DISTRICTS)
LOCAL_TEST_MODE_CHOICES = [(mode.value, mode.label) for mode in LOCAL_TEST_MODES]


class CustomTest(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="автор",
        related_name="custom_tests",
        on_delete=models.CASCADE,
    )
    title = models.CharField("название", max_length=120)
    mode = models.CharField(
        "режим тренировки",
        max_length=12,
        choices=LOCAL_TEST_MODE_CHOICES,
    )
    is_public = models.BooleanField("опубликован", default=False)
    region_ids = models.JSONField("порядок регионов", default=list)

    class Meta:
        ordering = ["-pk"]
        verbose_name = "пользовательский тест"
        verbose_name_plural = "пользовательские тесты"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(mode__in=LOCAL_TEST_MODES),
                name="custom_test_local_mode",
            ),
        ]

    def __str__(self):
        return self.title


class CustomTestResult(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="игрок",
        related_name="custom_test_results",
        on_delete=models.CASCADE,
    )
    test = models.ForeignKey(
        CustomTest, verbose_name="тест", null=True, on_delete=models.SET_NULL
    )
    submission_id = models.UUIDField("идентификатор прохождения", editable=False)
    test_title = models.CharField("название теста", max_length=120)
    mode = models.CharField("режим тренировки", max_length=12, choices=LOCAL_TEST_MODE_CHOICES)
    total = models.PositiveIntegerField("всего вопросов")
    first_try_count = models.PositiveIntegerField("верных ответов с первой попытки")
    region_scores = models.JSONField("результаты по регионам")
    finished_at = models.DateTimeField("время завершения", auto_now_add=True)

    class Meta:
        ordering = ["-finished_at", "-pk"]
        verbose_name = "результат пользовательского теста"
        verbose_name_plural = "результаты пользовательских тестов"
        constraints = [
            models.UniqueConstraint(fields=["user", "submission_id"], name="custom_test_result_unique_submission"),
            models.CheckConstraint(
                condition=models.Q(total__gt=0, first_try_count__lte=models.F("total")),
                name="custom_test_result_valid_score",
            ),
            models.CheckConstraint(
                condition=models.Q(mode__in=LOCAL_TEST_MODES),
                name="custom_test_result_local_mode",
            ),
        ]


class TrainingResult(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="пользователь",
        on_delete=models.CASCADE,
        related_name="training_results",
    )
    mode = models.CharField("режим тренировки", max_length=12, choices=TrainingMode.choices)
    region_id = models.SlugField("код региона", max_length=50, blank=True, default="")
    total = models.PositiveSmallIntegerField("всего вопросов")
    first_try_count = models.PositiveSmallIntegerField("верных ответов с первой попытки")
    finished_at = models.DateTimeField("время завершения", auto_now_add=True)
    submission_id = models.UUIDField("идентификатор попытки", null=True, blank=True, editable=False)

    class Meta:
        ordering = ["-finished_at", "-pk"]
        verbose_name = "результат тренировки"
        verbose_name_plural = "результаты тренировок"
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

    def __str__(self):
        return f"Результат тренировки №{self.pk}"


class LocalMapData(models.Model):
    region_id = models.SlugField(max_length=50, primary_key=True)
    boundary = models.JSONField()
    districts = models.JSONField()
    settlements = models.JSONField()
    metadata = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "локальная карта"
        verbose_name_plural = "локальные карты"


class Region(models.Model):
    id = models.SlugField("код региона", max_length=50, primary_key=True)
    name = models.CharField("название", max_length=150)
    capital = models.CharField("административный центр", max_length=150)
    flag = models.CharField("путь к файлу флага", max_length=255, blank=True)
    flag_source = models.URLField("источник изображения флага", max_length=500, blank=True)

    class Meta:
        ordering = ["name", "id"]
        verbose_name = "регион"
        verbose_name_plural = "регионы"

    def __str__(self):
        return self.name


class RegionAssociations(models.Model):
    region = models.OneToOneField(
        Region, verbose_name="регион", on_delete=models.CASCADE, related_name="associations"
    )
    contour = models.TextField("ассоциация по контуру", blank=True)
    flag = models.TextField("ассоциация по флагу", blank=True)
    capital = models.TextField("ассоциация по административному центру", blank=True)

    class Meta:
        verbose_name = "ассоциации региона"
        verbose_name_plural = "ассоциации региона"

    def __str__(self):
        return self._meta.verbose_name
