from pathlib import Path

import django
from django.core.management import call_command


def main():
    django.setup()

    from training.models import Region

    call_command("migrate", interactive=False)

    if not Region.objects.exists():
        fixture = Path("/restore/catalog.json.gz")
        if fixture.is_file():
            call_command("loaddata", str(fixture))
        else:
            call_command("import_catalog")

    call_command("collectstatic", interactive=False, verbosity=0)


if __name__ == "__main__":
    main()