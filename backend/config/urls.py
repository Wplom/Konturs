import json

from django.conf import settings
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from django.views.decorators.http import require_GET

from training import custom_tests
from training.models import LocalMapData
from training.views import results

from . import account_views


def city_population_sources(page):
    return [
        {
            "label": "Население на 1 января 2025 года · CityPopulation по данным Росстата",
            "url": f"https://www.citypopulation.de/en/russia/{page}/",
        },
    ]


LOCAL_MAP_REGIONS = {
    "tatarstan": {
        "name": "Татарстан",
        "bounds": [[47.23702, 56.67817], [54.26570, 53.97424]],
        "populationSources": city_population_sources("tatarstan"),
    },
    "ru-ark": {
        "name": "Архангельская область",
        "bounds": [[35.26, 82.07], [69.97, 60.62]],
        "settlementBounds": [[35.26, 66.60], [48.40, 60.62]],
        "populationSources": city_population_sources("archangelsk"),
    },
    "ru-nen": {
        "name": "Ненецкий автономный округ",
        "bounds": [[41.30, 70.74], [65.68, 65.81]],
        "settlementBounds": [[44.30, 68.15], [58.35, 66.42]],
        "includesRuralSettlements": True,
        "minSettlementPopulation": 1000,
        "populationSources": [
            {
                "label": "Нарьян-Мар и Искателей · оценка на 1 января 2025 года",
                "url": "https://www.citypopulation.de/en/russia/archangelsk/",
            },
            {
                "label": "Сёла и посёлки · перепись 2010 года",
                "url": "https://ru.wikipedia.org/wiki/Населённые_пункты_Ненецкого_автономного_округа",
            },
        ],
    },
    "ru-psk": {
        "name": "Псковская область",
        "bounds": [[27.31749, 59.02116], [31.51786, 55.58830]],
        "populationSources": city_population_sources("pskov"),
    },
    "ru-ngr": {
        "name": "Новгородская область",
        "bounds": [[29.61873, 59.43276], [36.23561, 56.90907]],
        "populationSources": city_population_sources("novgorod"),
    },
    "ru-tve": {
        "name": "Тверская область",
        "bounds": [[30.72839, 58.86287], [38.32686, 55.63203]],
        "populationSources": city_population_sources("tver"),
    },
    "ru-smo": {
        "name": "Смоленская область",
        "bounds": [[30.75157, 56.06705], [35.39500, 53.40869]],
        "populationSources": city_population_sources("smolensk"),
    },
    "ru-vla": {
        "name": "Владимирская область",
        "bounds": [[38.26810, 56.81268], [42.97613, 55.10142]],
        "populationSources": city_population_sources("vladimir"),
    },
    "ru-iva": {
        "name": "Ивановская область",
        "bounds": [[39.37404, 57.74013], [43.32461, 56.35236]],
        "populationSources": city_population_sources("ivanovo"),
    },
    "ru-kos": {
        "name": "Костромская область",
        "bounds": [[40.39010, 59.62360], [47.63951, 57.27217]],
        "populationSources": city_population_sources("kostroma"),
    },
    "ru-mur": {
        "name": "Мурманская область",
        "bounds": [[28.41579, 70.15297], [42.50570, 65.69181]],
        "populationSources": city_population_sources("murmansk"),
    },
}


def read_map_data(filename):
    file_path = settings.BASE_DIR / "data" / filename

    with file_path.open(encoding="utf-8") as file:
        return json.load(file)


@require_GET
def local_map(request, region_id, *, name):
    region = LOCAL_MAP_REGIONS.get(region_id)
    if region is None:
        return JsonResponse(
            {"error": "Карта региона не найдена"},
            status=404,
            json_dumps_params={"ensure_ascii": False},
        )

    stored_map = LocalMapData.objects.filter(pk=region_id).first()
    if stored_map is None:
        boundary = read_map_data(f"{region_id}-boundary.geojson")
        districts = read_map_data(f"{region_id}-districts.geojson")
        settlements = read_map_data(f"{region_id}-settlements.json")
    else:
        boundary = stored_map.boundary
        districts = stored_map.districts
        settlements = stored_map.settlements

    settlements = sorted(settlements, key=lambda settlement: settlement["population"], reverse=True)
    minimum_population = region.get("minSettlementPopulation")

    if minimum_population is None:
        settlements = settlements[:10]
    else:
        settlements = [
            settlement
            for settlement in settlements
            if settlement["population"] >= minimum_population
        ]

    return JsonResponse(
        {
            "region": {"id": region_id, **region, "name": name},
            "boundary": boundary,
            "districts": districts["features"],
            "settlements": settlements,
        },
        json_dumps_params={"ensure_ascii": False},
    )


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/session/", account_views.session, name="auth-session"),
    path("api/auth/register/", account_views.register, name="auth-register"),
    path("api/auth/login/", account_views.login, name="auth-login"),
    path("api/auth/logout/", account_views.logout, name="auth-logout"),
    path("api/training/results/", results, {"regions": LOCAL_MAP_REGIONS}, name="training-results"),
    path("api/custom-tests/", custom_tests.tests, {"legacy_regions": LOCAL_MAP_REGIONS}, name="custom-tests"),
    path("api/custom-tests/<int:test_id>/", custom_tests.detail, {"legacy_regions": LOCAL_MAP_REGIONS}, name="custom-test"),
    path("api/custom-tests/<int:test_id>/results/", custom_tests.submit_result, name="custom-test-results"),
    path("api/regions/", include("training.catalog_urls"), {
        "legacy_regions": LOCAL_MAP_REGIONS,
        "legacy_local_map": local_map,
    }),
]
