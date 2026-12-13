import json

from django.conf import settings
from django.contrib import admin
from django.http import JsonResponse
from django.urls import path
from django.views.decorators.http import require_GET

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
    "ru-pri": {
            "name": "Приморский край",
            "bounds": [[130.39450, 48.46524], [139.30939, 42.12271]],
            "populationSources": city_population_sources("primorskijkraj"),
        },
    "ru-amu": {
            "name": "Амурская область",
            "bounds": [[119.65615, 57.06051], [134.92091, 48.85310]],
            "populationSources": city_population_sources("amur"),
        },
    "ru-bel": {
                "name": "Белгородская область",
                "bounds": [[35.32576, 51.43029], [39.28077, 49.79688]],
                "populationSources": city_population_sources("belgorod"),
            },
    "ru-bry": {
                "name": "Брянская область",
                "bounds": [[31.24257, 54.03403], [35.32513, 51.84379]],
                "populationSources": city_population_sources("bransk"),
            },
    "ru-vgg": {
                "name": "Волгоградская область",
                "bounds": [[41.16810, 51.24761], [47.43170, 47.44377]],
                "populationSources": city_population_sources("volgograd"),
            },
    "ru-ast": {
                "name": "Астраханская область",
                "bounds": [[44.96098, 48.86357], [49.88612, 45.00827]],
                "populationSources": city_population_sources("astrachan"),
            },
    "ru-alt": {
                "name": "Алтайский край",
                "bounds": [[77.88914, 54.45333], [87.17116, 50.63999]],
                "populationSources": city_population_sources("altaskijkraj"),
            },
    "ru-vor": {
                "name": "Воронежская область",
                "bounds": [[38.13775, 52.10305], [42.94734, 49.55813]],
                "populationSources": city_population_sources("voronez"),
                },
    "ru-yev": {
                "name": "Еврейская автономная область",
                "bounds": [[130.52153, 49.49401], [134.99235, 47.65652]],
                "populationSources": city_population_sources("jevrejskijavtonomnyjoblast"),
                },
    "ru-zab": {
                "name": "Забайкальский край",
                "bounds": [[107.73421, 58.43906], [122.14612, 49.15503]],
                "populationSources": city_population_sources("zabajkalskijkraj"),
                },
    "ru-irk": {
                "name": "Иркутская область",
                "bounds": [[95.64718, 64.32173], [119.13867, 51.12989]],
                "populationSources": city_population_sources("irkutsk"),
                },
    

    
}


def read_map_data(filename):
    file_path = settings.BASE_DIR / "data" / filename

    with file_path.open(encoding="utf-8") as file:
        return json.load(file)


@require_GET
def local_map(request, region_id):
    region = LOCAL_MAP_REGIONS.get(region_id)
    if region is None:
        return JsonResponse(
            {"error": "Карта региона не найдена"},
            status=404,
            json_dumps_params={"ensure_ascii": False},
        )

    settlements = sorted(
        read_map_data(f"{region_id}-settlements.json"),
        key=lambda settlement: settlement["population"],
        reverse=True,
    )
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
            "region": {"id": region_id, **region},
            "boundary": read_map_data(f"{region_id}-boundary.geojson"),
            "districts": read_map_data(f"{region_id}-districts.geojson")["features"],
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
    path("api/regions/<slug:region_id>/local-map/", local_map, name="region-local-map"),
]
