from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from training.models import Region, RegionAssociations

from .import_local_map import read_json


class Command(BaseCommand):
    help = "Импортирует справочник регионов и ассоциации в PostgreSQL."

    @transaction.atomic
    def handle(self, *args, **options):
        root = settings.BASE_DIR.parent
        regions = read_json(root / "public" / "data" / "regions.json")
        associations = read_json(root / "src" / "data" / "region-associations.json")

        if not isinstance(regions, list) or not regions or not isinstance(associations, dict):
            raise CommandError("Ожидаются непустой список регионов и словарь ассоциаций.")

        seen = set()
        for item in regions:
            if not isinstance(item, dict):
                raise CommandError("Каждый регион в regions.json должен быть объектом.")
            fields = {
                "id": item.get("id"),
                "name": item.get("name"),
                "capital": item.get("capital"),
                "flag": item.get("flag", ""),
                "flag_source": item.get("flagSource", ""),
            }
            if not all(isinstance(value, str) for value in fields.values()):
                raise CommandError(f"Некорректные поля региона: {fields['id']}.")
            region_id = fields["id"]
            if region_id in seen:
                raise CommandError(f"Регион {region_id} повторяется.")
            seen.add(region_id)
            try:
                Region(**fields).full_clean(validate_unique=False)
            except ValidationError as error:
                raise CommandError(f"Регион {region_id}: {error.message_dict}") from error

            fields.pop("id")
            region, _ = Region.objects.update_or_create(pk=region_id, defaults=fields)

            if region_id in associations:
                source = associations[region_id]
                if not isinstance(source, dict):
                    raise CommandError(f"Ассоциации {region_id} должны быть объектом.")
                texts = {
                    "contour": source.get("name", ""),
                    "flag": source.get("flag", ""),
                    "capital": source.get("capital", ""),
                }
                if not all(isinstance(value, str) for value in texts.values()):
                    raise CommandError(f"Ассоциации {region_id} должны быть строками.")
                RegionAssociations.objects.update_or_create(region=region, defaults=texts)

        if associations.keys() - seen:
            raise CommandError("В region-associations.json есть идентификаторы вне каталога.")

        self.stdout.write(self.style.SUCCESS(
            f"Импортировано регионов: {len(seen)}. Комплектов ассоциаций: {len(associations)}."
        ))
