from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import IntegrityError, transaction
from django.http import HttpResponse, JsonResponse
from django.views.decorators.http import require_http_methods

from .catalog_permissions import ADD_REGION, CHANGE_REGION, DELETE_REGION, IMPORT_LOCAL_MAP
from .forms import LocalMapImportForm, RegionCreateForm, RegionForm
from .models import LocalMapData, Region


def region_data(region, map_modes, include_associations=False):
    data = {
        "id": region.pk,
        "name": region.name,
        "capital": region.capital,
        "flag": region.flag,
        "flagSource": region.flag_source,
        "hasLocalMap": region.pk in map_modes,
        "localModes": map_modes.get(region.pk, ()),
    }

    if include_associations:
        associations = getattr(region, "associations", None)
        data["associations"] = {
            "name": associations.contour,
            "flag": associations.flag,
            "capital": associations.capital,
        } if associations else None

    return data


def available_map_modes(legacy_regions):
    default_modes = ("cities", "districts")
    stored = LocalMapData.objects.exclude(metadata={}).values_list("region_id", "metadata__localModes")
    return {**dict.fromkeys(legacy_regions, default_modes), **{
        region_id: modes or default_modes for region_id, modes in stored
    }}


@require_http_methods(["GET", "POST"])
def regions_list(request, legacy_regions, legacy_local_map):
    if request.method == "POST":
        return create_region(request)

    include_associations = request.GET.get("include") == "associations"
    regions = Region.objects.all()
    if include_associations:
        regions = regions.select_related("associations")

    map_modes = available_map_modes(legacy_regions)
    return JsonResponse(
        [region_data(region, map_modes, include_associations) for region in regions],
        safe=False,
    )


@require_http_methods(["GET", "POST", "DELETE"])
def region_detail(request, region_id, legacy_regions, legacy_local_map):
    if request.method == "POST":
        return update_region(request, region_id)
    if request.method == "DELETE":
        return delete_region(request, region_id)

    region = Region.objects.select_related("associations").filter(pk=region_id).first()
    if region is None:
        return JsonResponse({"error": "Регион не найден."}, status=404)

    return JsonResponse(region_data(region, available_map_modes(legacy_regions), True))


@require_http_methods(["GET", "POST"])
def local_map(request, region_id, legacy_regions, legacy_local_map):
    if request.method == "POST":
        return import_local_map(request, region_id)

    name = Region.objects.filter(pk=region_id).values_list("name", flat=True).first()
    if name is None:
        return JsonResponse({"error": "Регион не найден."}, status=404)

    stored = LocalMapData.objects.exclude(metadata={}).filter(pk=region_id).first()
    if stored is None:
        return legacy_local_map(request, region_id, name=name)

    settings = {**legacy_regions.get(region_id, {}), **stored.metadata, "id": region_id, "name": name}
    settlements = sorted(stored.settlements, key=lambda place: place["population"], reverse=True)
    minimum = settings.get("minSettlementPopulation")
    if minimum is None:
        settlements = settlements[:10]
    else:
        settlements = [place for place in settlements if place["population"] >= minimum]

    return JsonResponse({
        "region": settings,
        "boundary": stored.boundary,
        "districts": stored.districts["features"],
        "settlements": settlements,
    })


def create_region(request):
    if not request.user.has_perm(ADD_REGION):
        return JsonResponse({"error": "У вас нет права добавлять регионы."}, status=403)

    form = RegionCreateForm(request.POST)
    if not form.is_valid():
        return JsonResponse({"fields": form.errors.get_json_data()}, status=400)

    region = form.save(commit=False)
    try:
        with transaction.atomic():
            region.save(force_insert=True)
            form.save_associations()
    except IntegrityError:
        if not Region.objects.filter(pk=region.pk).exists():
            raise
        return JsonResponse({"error": "Регион с таким кодом уже есть в каталоге."}, status=409)

    return JsonResponse({"id": region.pk}, status=201)


@transaction.atomic
def update_region(request, region_id):
    if not request.user.has_perm(CHANGE_REGION):
        return JsonResponse({"error": "У вас нет права изменять регионы."}, status=403)

    region = Region.objects.select_for_update().filter(pk=region_id).first()
    if region is None:
        return JsonResponse({"error": "Регион не найден."}, status=404)

    form = RegionForm(request.POST, instance=region)
    if not form.is_valid():
        return JsonResponse({"fields": form.errors.get_json_data()}, status=400)

    form.save()
    form.save_associations()
    return JsonResponse({"id": region.pk})


@transaction.atomic
def delete_region(request, region_id):
    if not request.user.has_perm(DELETE_REGION):
        return JsonResponse({"error": "У вас нет права удалять регионы."}, status=403)

    region = Region.objects.select_for_update().filter(pk=region_id).first()
    if region is None:
        return JsonResponse({"error": "Регион не найден."}, status=404)

    LocalMapData.objects.filter(pk=region_id).delete()
    region.delete()
    return HttpResponse(status=204)


def import_local_map(request, region_id):
    if not request.user.has_perm(IMPORT_LOCAL_MAP):
        return JsonResponse({"error": "У вас нет права импортировать карты."}, status=403)
    if not Region.objects.filter(pk=region_id).exists():
        return JsonResponse({"error": "Регион не найден."}, status=404)

    form = LocalMapImportForm(request.POST)
    if not form.is_valid():
        return JsonResponse({"fields": form.errors.get_json_data()}, status=400)

    options = form.cleaned_data.copy()
    osm_id = options.pop("osm_id")
    try:
        call_command("sync_local_map", region_id, osm_id, **options)
    except CommandError as error:
        return JsonResponse({"error": str(error)}, status=422)

    return JsonResponse({"id": region_id})
