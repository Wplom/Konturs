import json
from uuid import UUID

from django.core.exceptions import ValidationError
from django.core.paginator import Paginator
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods

from .custom_tests import custom_result_data
from .models import CustomTestResult, LocalMapData, Region, TrainingResult


def result_data(result, region_names):
    return {
        "id": result.pk,
        "mode": result.mode,
        "modeLabel": result.get_mode_display(),
        "regionName": region_names.get(result.region_id) or result.region_id or "Россия",
        "total": result.total,
        "firstTryCount": result.first_try_count,
        "finishedAt": result.finished_at,
    }


def round_history(history, regions):
    history = list(history)
    ids = {result.region_id for result in history if result.region_id}
    names = {region_id: regions[region_id]["name"] for region_id in ids if region_id in regions}
    names.update(Region.objects.filter(pk__in=ids).values_list("pk", "name"))
    return [result_data(result, names) for result in history]


def training_history(request, regions):
    rounds = TrainingResult.objects.filter(user=request.user)
    tests = CustomTestResult.objects.filter(user=request.user)
    kind = request.GET.get("kind")
    if kind is None:
        return JsonResponse({
            "results": round_history(rounds[:20], regions),
            "customTests": [custom_result_data(result) for result in tests[:20]],
        })

    if kind == "rounds":
        page = Paginator(rounds, 10).get_page(request.GET.get("page"))
        items = round_history(page.object_list, regions)
    elif kind == "tests":
        page = Paginator(tests, 10).get_page(request.GET.get("page"))
        items = [custom_result_data(result) for result in page.object_list]
    else:
        return JsonResponse({"error": "Выбери раунды или пройденные тесты."}, status=400)

    return JsonResponse({
        "results": items,
        "page": page.number,
        "pageCount": page.paginator.num_pages,
    })


@never_cache
@require_http_methods(["GET", "POST"])
def results(request, regions):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Войди, чтобы сохранять и смотреть результаты."}, status=401)

    if request.method == "GET":
        return training_history(request, regions)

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

    region_id = fields["region_id"]
    if (
        region_id
        and region_id not in regions
        and not LocalMapData.objects.exclude(metadata={}).filter(pk=region_id).exists()
    ):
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

    names = dict(Region.objects.filter(pk=region_id).values_list("pk", "name"))
    if region_id in regions:
        names.setdefault(region_id, regions[region_id]["name"])
    return JsonResponse({"result": result_data(result, names)}, status=201 if created else 200)
