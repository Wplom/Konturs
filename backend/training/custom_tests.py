import json
from uuid import UUID

from django.db.models import Q
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods

from .catalog_views import available_map_modes
from .models import CustomTest, CustomTestResult, LOCAL_TEST_MODES, Region


def visible_tests(user):
    visible = Q(is_public=True)
    if user.is_authenticated:
        visible |= Q(owner=user)
    return CustomTest.objects.filter(visible).select_related("owner")


def summary(test, user):
    return {
        "id": test.pk,
        "title": test.title,
        "mode": test.mode,
        "isPublic": test.is_public,
        "isOwner": test.owner_id == user.pk,
        "author": test.owner.get_username(),
        "regionCount": len(test.region_ids),
    }


def save_test(request, test, legacy_regions):
    try:
        data = json.loads(request.body)
    except (ValueError, UnicodeDecodeError):
        data = None
    if not isinstance(data, dict):
        return JsonResponse({"error": "Отправьте данные теста в формате JSON."}, status=400)

    title = data.get("title")
    mode = data.get("mode")
    is_public = data.get("isPublic", False)
    region_ids = data.get("regionIds")
    if not isinstance(title, str) or not title.strip() or len(title.strip()) > 120 or "\x00" in title:
        return JsonResponse({"error": "Введите название длиной до 120 символов."}, status=400)
    if mode not in LOCAL_TEST_MODES or type(is_public) is not bool:
        return JsonResponse({"error": "Проверьте режим и видимость теста."}, status=400)
    if (
        not isinstance(region_ids, list)
        or not region_ids
        or not all(isinstance(item, str) and 0 < len(item) <= 50 and "\x00" not in item for item in region_ids)
        or len(set(region_ids)) != len(region_ids)
    ):
        return JsonResponse({"error": "Добавьте хотя бы один регион. Регионы не должны повторяться."}, status=400)

    selected = set(region_ids)
    map_modes = available_map_modes(legacy_regions)
    if not all(mode in map_modes.get(region_id, ()) for region_id in selected) or Region.objects.filter(pk__in=selected).count() != len(selected):
        return JsonResponse({"error": "У каждого выбранного региона должна быть карта для этого режима."}, status=400)

    creating = test.pk is None
    test.title = title.strip()
    test.mode = mode
    test.is_public = is_public
    test.region_ids = region_ids
    if creating:
        test.save()
    else:
        test.save(update_fields=["title", "mode", "is_public", "region_ids"])
    return JsonResponse({"id": test.pk}, status=201 if creating else 200)


@never_cache
@require_http_methods(["GET", "POST"])
def tests(request, legacy_regions):
    if request.method == "POST":
        if not request.user.is_authenticated:
            return JsonResponse({"error": "Войдите, чтобы создать тест."}, status=401)
        return save_test(request, CustomTest(owner=request.user), legacy_regions)

    return JsonResponse({
        "canCreate": request.user.is_authenticated,
        "tests": [summary(test, request.user) for test in visible_tests(request.user)],
    })


@never_cache
@require_http_methods(["GET", "POST"])
def detail(request, test_id, legacy_regions):
    test = visible_tests(request.user).filter(pk=test_id).first()
    if test is None:
        return JsonResponse({"error": "Тест не найден."}, status=404)
    if request.method == "POST":
        if test.owner_id != request.user.pk:
            return JsonResponse({"error": "Изменить тест может только его автор."}, status=403)
        return save_test(request, test, legacy_regions)

    names = dict(Region.objects.filter(pk__in=test.region_ids).values_list("pk", "name"))
    map_modes = available_map_modes(legacy_regions)
    return JsonResponse({
        **summary(test, request.user),
        "regions": [
            {
                "id": region_id,
                "name": names.get(region_id, region_id),
                "available": region_id in names and test.mode in map_modes.get(region_id, ()),
            }
            for region_id in test.region_ids
        ],
    })


def custom_result_data(result):
    return {
        "id": result.pk,
        "testTitle": result.test_title,
        "modeLabel": result.get_mode_display(),
        "total": result.total,
        "firstTryCount": result.first_try_count,
        "regionScores": result.region_scores,
        "finishedAt": result.finished_at,
    }


def result_response(result, test_id, mode, scores, created=False):
    fields = ("regionId", "total", "firstTryCount")
    saved_scores = [{field: score[field] for field in fields} for score in result.region_scores]
    if result.test_id != test_id or result.mode != mode or saved_scores != scores:
        return JsonResponse({"error": "Это прохождение уже сохранено с другим результатом."}, status=409)
    return JsonResponse({"result": custom_result_data(result)}, status=201 if created else 200)


@never_cache
@require_http_methods(["POST"])
def submit_result(request, test_id):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Войди, чтобы сохранить прохождение."}, status=401)

    try:
        body = json.loads(request.body)
        if not isinstance(body, dict):
            raise ValueError
        submission_id = UUID(body["submissionId"])
        mode = body["mode"]
        rows = body["scores"]
        if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
            raise ValueError
        scores = [
            {key: row[key] for key in ("regionId", "total", "firstTryCount")}
            for row in rows
        ]
    except (ValueError, KeyError, TypeError, AttributeError):
        return JsonResponse({"error": "В запросе не хватает данных прохождения."}, status=400)

    if mode not in LOCAL_TEST_MODES or not scores or not all(
        isinstance(score["regionId"], str)
        and type(score["total"]) is int
        and type(score["firstTryCount"]) is int
        and 0 <= score["firstTryCount"] <= score["total"] <= 32767
        for score in scores
    ):
        return JsonResponse({"error": "Проверь режим и результаты по регионам."}, status=400)

    total = sum(score["total"] for score in scores)
    if not total:
        return JsonResponse({"error": "В прохождении должен быть хотя бы один завершённый раунд."}, status=400)

    existing = CustomTestResult.objects.filter(user=request.user, submission_id=submission_id).first()
    if existing is not None:
        return result_response(existing, test_id, mode, scores)

    test = visible_tests(request.user).filter(pk=test_id).first()
    if test is None:
        return JsonResponse({"error": "Тест недоступен."}, status=404)
    if mode != test.mode or [score["regionId"] for score in scores] != test.region_ids:
        return JsonResponse({"error": "Состав или режим теста изменился. Открой его заново."}, status=409)

    names = dict(Region.objects.filter(pk__in=test.region_ids).values_list("pk", "name"))
    result, created = CustomTestResult.objects.get_or_create(
        user=request.user,
        submission_id=submission_id,
        defaults={
            "test": test,
            "test_title": test.title,
            "mode": test.mode,
            "total": total,
            "first_try_count": sum(score["firstTryCount"] for score in scores),
            "region_scores": [
                {**score, "regionName": names.get(score["regionId"], score["regionId"])}
                for score in scores
            ],
        },
    )
    return result_response(result, test_id, mode, scores, created)
