import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from training.models import LocalMapData, Region

from .import_local_map import read_json


class Command(BaseCommand):
    help = "Собирает локальную карту и сразу сохраняет её в PostgreSQL."

    def add_arguments(self, parser):
        parser.add_argument("region_id")
        parser.add_argument("osm_id")
        source = parser.add_mutually_exclusive_group()
        source.add_argument("--citypopulation")
        source.add_argument("--settlements-csv", type=Path)
        parser.add_argument("--min-population", type=int)
        parser.add_argument("--include-uncovered-area", action="store_true")
        parser.add_argument("--include-urban-settlements", action="store_true")
        parser.add_argument("--district-ids", nargs="+")
        parser.add_argument("--district-level")
        parser.add_argument("--iso-code")

    def handle(self, *args, **options):
        region_id = options["region_id"]
        if not Region.objects.filter(pk=region_id).exists():
            raise CommandError(f"В справочнике нет региона {region_id}. Сначала добавь его в каталог.")

        try:
            from shapely import get_coordinates
            from shapely.geometry import shape
        except ImportError as error:
            raise CommandError("Установи shapely и beautifulsoup4 в Python-окружение Django.") from error

        generator = settings.BASE_DIR.parent / "scripts" / "build_local_map.py"
        if not generator.is_file():
            raise CommandError("Файл scripts/build_local_map.py отсутствует.")

        arguments = [sys.executable, "-X", "utf8", str(generator), region_id, options["osm_id"]]
        for option in ("citypopulation", "settlements_csv", "min_population", "district_level", "iso_code"):
            if options[option] not in (None, ""):
                arguments.extend(("--" + option.replace("_", "-"), str(options[option])))
        for option in ("include_uncovered_area", "include_urban_settlements"):
            if options[option]:
                arguments.append("--" + option.replace("_", "-"))
        if options["district_ids"]:
            arguments.extend(("--district-ids", *options["district_ids"]))

        with TemporaryDirectory(prefix="kontury-map-") as directory:
            data_dir = Path(directory)
            try:
                subprocess.run(
                    [*arguments, "--output-dir", str(data_dir)],
                    stderr=subprocess.PIPE,
                    encoding="utf-8",
                    errors="replace",
                    check=True,
                )
            except subprocess.CalledProcessError as error:
                detail = next(
                    (
                        line for line in error.stderr.splitlines()
                        if line.startswith("Ошибка подготовки карты:")
                    ),
                    "Генератор не смог собрать карту. Проверьте доступность источников и параметры импорта.",
                )
                raise CommandError(detail) from error
            except OSError as error:
                raise CommandError("Не удалось запустить генератор карты.") from error

            boundary = read_json(data_dir / f"{region_id}-boundary.geojson")
            geometry = shape(boundary)
            west, south, east, north = geometry.bounds
            if east - west > 180:
                longitudes = get_coordinates(geometry)[:, 0] % 360
                wrapped_west = float(longitudes.min())
                wrapped_east = float(longitudes.max())
                if wrapped_east - wrapped_west > 180 or not wrapped_west <= 180 <= wrapped_east:
                    raise CommandError("Не удалось определить область просмотра через 180-й меридиан.")
                west = wrapped_west
                east = wrapped_east - 360

            sources = []
            if options["citypopulation"]:
                country = "ukraine" if region_id == "crimea" else "russia"
                sources.append({
                    "label": "Численность населения · CityPopulation",
                    "url": f"https://www.citypopulation.de/en/{country}/{options['citypopulation']}/",
                })
            metadata = {
                "bounds": [[west, north], [east, south]],
                "populationSources": sources,
                "includesRuralSettlements": bool(options["settlements_csv"]),
                "minSettlementPopulation": options["min_population"],
                "localModes": ["cities", "districts"] if options["citypopulation"] or options["settlements_csv"] else ["districts"],
            }

            with transaction.atomic():
                if not Region.objects.select_for_update().filter(pk=region_id).exists():
                    raise CommandError(f"Регион {region_id} удалён во время загрузки карты.")
                call_command("import_local_map", region_id, data_dir=data_dir, stdout=self.stdout)
                LocalMapData.objects.filter(pk=region_id).update(metadata=metadata)
