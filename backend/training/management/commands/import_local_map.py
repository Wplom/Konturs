import json
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_slug

from training.models import LocalMapData


def read_json(path):
    try:
        with path.open(encoding="utf-8-sig") as file:
            return json.load(file)
    except OSError as error:
        raise CommandError(f"Не удалось открыть {path}.") from error
    except ValueError as error:
        raise CommandError(f"В файле {path.name} некорректный JSON.") from error


def is_polygon(value):
    return (
        isinstance(value, dict)
        and value.get("type") in ("Polygon", "MultiPolygon")
        and isinstance(value.get("coordinates"), list)
        and bool(value["coordinates"])
    )


def is_district(value):
    if not isinstance(value, dict) or value.get("type") != "Feature":
        return False

    properties = value.get("properties")
    return (
        isinstance(value.get("id"), str)
        and isinstance(properties, dict)
        and isinstance(properties.get("name"), str)
        and is_polygon(value.get("geometry"))
    )


def is_settlement(value):
    return (
        isinstance(value, dict)
        and isinstance(value.get("id"), str)
        and isinstance(value.get("name"), str)
        and type(value.get("population")) is int
        and value["population"] >= 0
        and type(value.get("latitude")) in (int, float)
        and -90 <= value["latitude"] <= 90
        and type(value.get("longitude")) in (int, float)
        and -180 <= value["longitude"] <= 180
    )


class Command(BaseCommand):
    help = "Загружает три файла локальной карты из backend/data в PostgreSQL."

    def add_arguments(self, parser):
        parser.add_argument("region_id", help="Идентификатор региона в проекте, например ru-mur")
        parser.add_argument("--data-dir", type=Path, default=settings.BASE_DIR / "data")

    def handle(self, *args, **options):
        region_id = options["region_id"]
        try:
            validate_slug(region_id)
        except ValidationError as error:
            raise CommandError("Укажи идентификатор региона вроде ru-mur.") from error

        if len(region_id) > LocalMapData._meta.get_field("region_id").max_length:
            raise CommandError("Идентификатор региона слишком длинный.")

        data_dir = options["data_dir"]
        boundary = read_json(data_dir / f"{region_id}-boundary.geojson")
        districts = read_json(data_dir / f"{region_id}-districts.geojson")
        settlements = read_json(data_dir / f"{region_id}-settlements.json")

        if not is_polygon(boundary):
            raise CommandError("Файл границы должен содержать Polygon или MultiPolygon.")

        if (
            not isinstance(districts, dict)
            or districts.get("type") != "FeatureCollection"
            or not isinstance(districts.get("features"), list)
            or not all(is_district(item) for item in districts["features"])
        ):
            raise CommandError("Файл районов должен содержать FeatureCollection с корректными контурами.")

        if not isinstance(settlements, list) or not all(is_settlement(item) for item in settlements):
            raise CommandError("Файл населённых пунктов должен содержать список с населением и координатами.")

        for entries in (districts["features"], settlements):
            if len({item["id"] for item in entries}) != len(entries):
                raise CommandError("В исходных данных повторяются идентификаторы.")

        _, created = LocalMapData.objects.update_or_create(
            region_id=region_id,
            defaults={"boundary": boundary, "districts": districts, "settlements": settlements},
        )

        action = "Создана" if created else "Обновлена"
        self.stdout.write(self.style.SUCCESS(
            f"{action} карта {region_id}. Контуры — {len(districts['features'])}. "
            f"Населённые пункты — {len(settlements)}."
        ))
