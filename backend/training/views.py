import json
from uuid import UUID

from django.core.exceptions import ValidationError
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods

from .models import TrainingResult


def result_data(result, regions):
    region = regions.get(result.region_id)
    return {
        "id": result.pk,
        "mode": result.mode,
        "modeLabel": result.get_mode_display(),
        "regionName": region["name"] if region else result.region_id or "Россия",
        "total": result.total,
        "firstTryCount": result.first_try_count,
        "finishedAt": result.finished_at,
    }


@never_cache
@require_http_methods(["GET", "POST"])
def results(request, regions):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Войди, чтобы сохранять и смотреть результаты."}, status=401)

    if request.method == "GET":
        history = TrainingResult.objects.filter(user=request.user)[:20]
        return JsonResponse({"results": [result_data(result, regions) for result in history]})

    try:
        body = json.loads(request.body)
        if not isinstance(body, dict):
            raise ValueError
        submission_id = UUID(body["submissionId"])
        fields = {
            "mode": body["mode"],
            "region_id": body.get("regionId", ""),
            "total": body["total"],
            "first_try_count": body["firstTryCount"],
        }
    except (KeyError, TypeError, ValueError, AttributeError):
        return JsonResponse({"error": "В запросе не хватает данных раунда или их формат неверен."}, status=400)

    if (
        not isinstance(fields["mode"], str)
        or not isinstance(fields["region_id"], str)
        or type(fields["total"]) is not int
        or type(fields["first_try_count"]) is not int
    ):
        return JsonResponse({"error": "Проверь формат полей результата."}, status=400)

    if fields["region_id"] and fields["region_id"] not in regions:
        return JsonResponse({"error": "Карта выбранного региона недоступна."}, status=400)

    candidate = TrainingResult(user=request.user, **fields)
    try:
        candidate.full_clean(exclude={"submission_id"})
    except ValidationError:
        return JsonResponse({"error": "Проверь режим, регион и счёт раунда."}, status=400)

    result, created = TrainingResult.objects.get_or_create(
        user=request.user,
        submission_id=submission_id,
        defaults=fields,
    )
    if not created and any(getattr(result, name) != value for name, value in fields.items()):
        return JsonResponse({"error": "Этот раунд уже сохранён с другим результатом."}, status=409)

    return JsonResponse({"result": result_data(result, regions)}, status=201 if created else 200)
