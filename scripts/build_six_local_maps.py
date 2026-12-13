import subprocess
import sys
from pathlib import Path


REGIONS = [
    ("Новгородская область", "ru-ngr", "89331", "novgorod"),
    ("Тверская область", "ru-tve", "2095259", "tver"),
    ("Смоленская область", "ru-smo", "81996", "smolensk"),
    ("Владимирская область", "ru-vla", "72197", "vladimir"),
    ("Ивановская область", "ru-iva", "85617", "ivanovo"),
    ("Костромская область", "ru-kos", "85963", "kostroma"),
]

SUFFIXES = ("boundary.geojson", "districts.geojson", "settlements.json")


def main():
    generator = Path(__file__).with_name("build_local_map.py")
    if not generator.is_file():
        print(f"Положи build_local_map.py в папку {generator.parent}.", file=sys.stderr)
        return 1

    data_dir = generator.parent.parent / "backend" / "data"
    failed = []

    for name, region_id, osm_id, citypopulation in REGIONS:
        print(f"\n{name}", flush=True)

        paths = [data_dir / f"{region_id}-{suffix}" for suffix in SUFFIXES]
        if all(path.is_file() for path in paths):
            print("Все три файла уже есть. Пропускаю.", flush=True)
            continue
        if any(path.exists() for path in paths):
            print(f"В {data_dir} есть только часть файлов. Проверь комплект.", file=sys.stderr)
            failed.append(name)
            continue

        result = subprocess.run([
            sys.executable,
            str(generator),
            region_id,
            osm_id,
            "--citypopulation", citypopulation,
        ])
        if result.returncode != 0:
            failed.append(name)

    if failed:
        print("\nТребуют проверки: " + ", ".join(failed), file=sys.stderr)
        return 1

    print(f"\nВсе шесть регионов готовы в {data_dir}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
