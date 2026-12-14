import argparse
import csv
import json
import re
import sys
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from xml.etree import ElementTree

from bs4 import BeautifulSoup
from shapely import (
    build_area,
    coverage_invalid_edges,
    coverage_is_valid,
    coverage_simplify,
    get_parts,
    make_valid,
    orient_polygons,
    set_precision,
    union_all,
)
from shapely.errors import GEOSException
from shapely.geometry import LineString, Point, mapping, shape


PROJECT_ROOT = Path(__file__).resolve().parents[1]
OSM_API = "https://api.openstreetmap.org/api/0.6"
POLYGON_API = "https://polygons.openstreetmap.fr/get_geojson.py"
WIKIDATA_API = "https://www.wikidata.org/w/api.php"
MAP_COORDINATE_GRID = 0.00001
REGION_ISO_CODES = {
    "buryatia": "RU-BU",
    "kaliningrad": "RU-KGD",
    "kamchatka": "RU-KAM",
    "karelia": "RU-KR",
    "tatarstan": "RU-TA",
}
FEDERAL_CITY_DISTRICT_LEVELS = {"ru-mow": "8", "ru-spe": "5", "sevastopol": "5"}
# These OSM relations use Wikidata identifiers instead of ISO3166-2 tags.
REGION_OSM_IDENTITIES = {
    "crimea": ("3795586", "Q15966495"),
    "sevastopol": ("3788485", "Q17436425"),
}
# The current Crimea relation omits these four districts from its subareas.
CRIMEA_ADDITIONAL_DISTRICTS = ("19261230", "1754552", "1754553", "1754558")
# Sarov's OSM municipal boundary spans Nizhny Novgorod Oblast and Mordovia.
SHARED_DISTRICT_SETTLEMENTS = {"ru-niz": {"2031968": "q193522"}}


def download(url):
    request = Request(url, headers={"User-Agent": "KonturyMapBuilder/1.0 (educational geography project)"})
    for attempt in range(3):
        try:
            with urlopen(request, timeout=30) as response:
                return response.read()
        except HTTPError as error:
            if attempt == 2 or error.code not in (429, 500, 502, 503, 504):
                raise
            delay = error.headers.get("Retry-After", "")
            seconds = int(delay) if delay.isdecimal() else 2 ** (attempt + 1)
            if seconds > 60:
                raise
            time.sleep(seconds)
        except (URLError, TimeoutError):
            if attempt == 2:
                raise
            time.sleep(2 ** (attempt + 1))


def osm_tags(element):
    return {tag.attrib["k"]: tag.attrib["v"] for tag in element.findall("tag")}


def load_relations(ids):
    root = ElementTree.fromstring(download(f"{OSM_API}/relations?relations={','.join(ids)}"))
    relations = {relation.attrib["id"]: relation for relation in root.findall("relation")}
    if set(relations) != set(ids):
        raise ValueError("OpenStreetMap вернул неполный список запрошенных границ.")
    return [relations[relation_id] for relation_id in ids]


def load_polygon(relation_id):
    print(f"Загружаю контур OSM {relation_id}", flush=True)
    time.sleep(0.35)
    data = json.loads(download(f"{POLYGON_API}?id={relation_id}&params=0"))
    return validate_polygon(make_valid(shape(data)), relation_id)


def validate_polygon(polygon, relation_id):
    if polygon.geom_type not in ("Polygon", "MultiPolygon") or polygon.is_empty or not polygon.is_valid:
        raise ValueError(f"Контур OSM {relation_id} не образует полигон.")

    parts = polygon.geoms if polygon.geom_type == "MultiPolygon" else [polygon]
    if any(part.bounds[2] - part.bounds[0] > 180 for part in parts):
        raise ValueError(f"Контур OSM {relation_id} пересекает 180-й меридиан и требует ручной проверки.")
    return polygon


def load_current_polygon(relation_id):
    print(f"Пересобираю контур {relation_id} напрямую из линий OpenStreetMap", flush=True)
    elements = json.loads(download(f"{OSM_API}/relation/{relation_id}/full.json"))["elements"]
    relations = {str(item["id"]): item for item in elements if item["type"] == "relation"}
    members = [
        item for item in relations[relation_id]["members"] if item["role"] in ("outer", "inner")
    ]
    if not any(item["role"] == "outer" for item in members) or any(
        item["type"] != "way" for item in members
    ):
        raise ValueError(f"Не удалось выделить линии внешней и внутренней границы OSM {relation_id}.")

    nodes = {
        item["id"]: (item["lon"], item["lat"]) for item in elements if item["type"] == "node"
    }
    ways = {item["id"]: item["nodes"] for item in elements if item["type"] == "way"}
    linework = union_all([
        LineString([nodes[node_id] for node_id in ways[item["ref"]]]) for item in members
    ])
    polygon = validate_polygon(build_area(linework), relation_id)
    if not polygon.boundary.equals(linework):
        raise ValueError(f"Линии границы OSM {relation_id} не образуют замкнутые кольца.")
    return polygon


def subarea_ids(relation):
    return [
        member.attrib["ref"]
        for member in relation.findall("member")
        if member.get("type") == "relation" and member.get("role") == "subarea"
    ]


def build_districts(args):
    region = load_relations([args.osm_id])[0]
    tags = osm_tags(region)
    expected_iso = args.iso_code or REGION_ISO_CODES.get(args.region_id, args.region_id.upper())
    osm_identity = REGION_OSM_IDENTITIES.get(args.region_id)
    if tags.get("admin_level") != "4" or not (
        tags.get("ISO3166-2") == expected_iso or osm_identity == (args.osm_id, tags.get("wikidata"))
    ):
        if osm_identity is not None and not args.iso_code:
            raise ValueError(f"Для {args.region_id} укажи отношение OpenStreetMap {osm_identity[0]}.")
        raise ValueError(f"Для {args.region_id} ожидается отношение OSM уровня 4 с кодом {expected_iso}.")

    district_level = args.district_level or FEDERAL_CITY_DISTRICT_LEVELS.get(args.region_id, "6")
    district_ids = args.district_ids or subarea_ids(region)
    if district_ids and not args.district_ids and args.region_id == "ru-mow" and district_level == "8":
        districts = load_relations(district_ids)
        district_ids = [child for district in districts for child in subarea_ids(district)]
    if not args.district_ids and args.region_id == "crimea" and args.osm_id == REGION_OSM_IDENTITIES["crimea"][0]:
        district_ids.extend(CRIMEA_ADDITIONAL_DISTRICTS)
    if not district_ids:
        raise ValueError("В OSM нет списка районов. Их номера можно передать через --district-ids.")

    names = []
    ids = []
    shapes = []
    for relation in load_relations(list(dict.fromkeys(district_ids))):
        tags = osm_tags(relation)
        if tags.get("admin_level") != district_level or tags.get("boundary") != "administrative":
            continue
        name = tags.get("name:ru") or tags.get("name")
        if not name:
            raise ValueError(f"Отсутствует название района OSM {relation.attrib['id']}.")
        ids.append(relation.attrib["id"])
        names.append(name[0].upper() + name[1:])
        shapes.append(load_polygon(relation.attrib["id"]))

    if not shapes:
        raise ValueError(f"Не найдено границ районов уровня {district_level}.")

    region_shape = load_polygon(args.osm_id)
    if not coverage_is_valid(shapes):
        # The polygon service can return snapshots from different revisions of adjacent boundaries.
        shapes = [
            polygon if edge.is_empty else load_current_polygon(relation_id)
            for relation_id, polygon, edge in zip(ids, shapes, coverage_invalid_edges(shapes), strict=True)
        ]
        if not coverage_is_valid(shapes):
            conflicts = ", ".join(
                f"{name} ({relation_id})"
                for name, relation_id, edge in zip(names, ids, coverage_invalid_edges(shapes), strict=True)
                if not edge.is_empty
            )
            raise ValueError(f"После загрузки свежих линий OpenStreetMap границы всё ещё не сходятся: {conflicts}.")

    shared_districts = SHARED_DISTRICT_SETTLEMENTS.get(args.region_id, {})
    settlement_areas = {}
    for index, relation_id in enumerate(ids):
        if relation_id in shared_districts and not region_shape.covers(shapes[index]):
            settlement_areas[shared_districts[relation_id]] = shapes[index]
            intersection = shapes[index].intersection(region_shape)
            clipped = union_all([
                part for part in get_parts(intersection) if part.geom_type in ("Polygon", "MultiPolygon")
            ])
            shapes[index] = validate_polygon(clipped, relation_id)
            print(f"{names[index]}: использую часть округа в границе региона.", flush=True)

    district_union = union_all(shapes)
    outside = district_union.difference(region_shape).area / region_shape.area
    uncovered = region_shape.difference(district_union)
    uncovered_share = uncovered.area / region_shape.area

    if outside > 0.0025:
        raise ValueError(f"Районы выходят за границу региона на {outside:.1%} его площади.")
    if uncovered_share > 0.0025:
        if not args.include_uncovered_area:
            raise ValueError(
                f"Районы не покрывают {uncovered_share:.1%} площади региона. "
                "Если это проверенная территория вне районов, добавь --include-uncovered-area."
            )
        print(f"В общий контур добавлена территория вне районов ({uncovered_share:.1%}).")
        shapes.extend(
            orient_polygons(part)
            for part in get_parts(uncovered)
            if not set_precision(part, MAP_COORDINATE_GRID).is_empty
        )

    if not coverage_is_valid(shapes):
        raise ValueError("Границы районов и дополнительная территория не образуют согласованное покрытие.")

    simplified = [
        orient_polygons(set_precision(polygon, MAP_COORDINATE_GRID))
        for polygon in coverage_simplify(shapes, tolerance=0.002)
    ]
    if not coverage_is_valid(simplified) or any(
        polygon.is_empty or not polygon.is_valid for polygon in simplified
    ):
        raise ValueError("После упрощения часть границ потеряла корректную форму.")

    features = [
        {
            "type": "Feature",
            "id": f"osm-{osm_id}",
            "properties": {"name": name},
            "geometry": mapping(polygon),
        }
        for osm_id, name, polygon in zip(ids, names, simplified[:len(ids)], strict=True)
    ]
    features.sort(key=lambda feature: feature["properties"]["name"])
    boundary = orient_polygons(union_all(simplified))
    return boundary, {"type": "FeatureCollection", "features": features}, settlement_areas


def load_citypopulation(region_id, page, include_urban_settlements):
    country = "ukraine" if region_id == "crimea" else "russia"
    url = f"https://www.citypopulation.de/en/{country}/{page}/"
    soup = BeautifulSoup(download(url), "html.parser")
    table = soup.select_one("table#ts")
    if table is None:
        raise ValueError(f"Таблица городов не найдена в {url}")

    columns = table.select("thead th")
    dates = [
        (column["data-coldate"], index)
        for index, column in enumerate(columns)
        if column.has_attr("data-coldate")
    ]
    if not dates:
        raise ValueError(f"Не удалось определить дату численности населения в {url}")
    date, population_column = max(dates)

    statuses = {"City", "Urban Settlement"} if include_urban_settlements else {"City"}
    settlements = []
    for row in table.select("tbody tr"):
        cells = row.find_all("td", recursive=False)
        if len(cells) <= population_column or cells[2].get_text(strip=True) not in statuses:
            continue
        population = re.sub(r"[,\s]", "", cells[population_column].get_text(strip=True))
        if population.isdecimal():
            settlements.append({
                "id": cells[0].get("data-wd", "").lower(),
                "name": cells[1].get_text(strip=True),
                "population": int(population),
            })

    print(f"Население на {date} · {url}", flush=True)
    return settlements


def load_settlement_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        fields = {"id", "name", "population", "latitude", "longitude"}
        if not fields.issubset(reader.fieldnames or []):
            raise ValueError("В CSV нужны столбцы id,name,population,latitude,longitude.")
        settlements = []
        for row in reader:
            if any(row[field] is None for field in fields):
                raise ValueError(f"В строке CSV {reader.line_num} отсутствуют значения.")
            settlements.append({
                "id": row["id"].strip(),
                "name": row["name"].strip(),
                "population": int(row["population"]),
                "latitude": float(row["latitude"]),
                "longitude": float(row["longitude"]),
            })
        return settlements


def fill_coordinates(settlements, boundary, settlement_areas, *, use_russian_labels=False):
    for settlement in settlements:
        if not re.fullmatch(r"q[1-9][0-9]*", settlement["id"]):
            raise ValueError(f"У пункта «{settlement['name']}» нет идентификатора Wikidata. Используй CSV.")

    for start in range(0, len(settlements), 40):
        batch = settlements[start:start + 40]
        ids = "|".join(settlement["id"].upper() for settlement in batch)
        parameters = {"action": "wbgetentities", "ids": ids, "props": "claims", "format": "json"}
        if use_russian_labels:
            parameters.update(props="claims|labels", languages="ru")
        data = json.loads(download(f"{WIKIDATA_API}?{urlencode(parameters)}"))
        for settlement in batch:
            area = settlement_areas.get(settlement["id"], boundary)
            entity = data.get("entities", {}).get(settlement["id"].upper(), {})
            claims = entity.get("claims", {}).get("P625", [])
            for claim in sorted(claims, key=lambda value: value.get("rank") != "preferred"):
                value = claim["mainsnak"].get("datavalue", {}).get("value", {})
                if claim.get("rank") == "deprecated" or not value.get("globe", "").endswith("/Q2"):
                    continue
                latitude = round(value["latitude"], 5)
                longitude = round(value["longitude"], 5)
                if area.covers(Point(longitude, latitude)):
                    settlement.update(latitude=latitude, longitude=longitude)
                    russian_label = entity.get("labels", {}).get("ru", {}).get("value")
                    if russian_label:
                        settlement["name"] = russian_label
                    break
            else:
                raise ValueError(f"Координаты «{settlement['name']}» отсутствуют или лежат вне выбранного региона. Используй CSV.")


def choose_settlements(args, boundary, settlement_areas):
    if args.settlements_csv:
        settlements = load_settlement_csv(args.settlements_csv)
    else:
        settlements = load_citypopulation(args.region_id, args.citypopulation, args.include_urban_settlements)

    settlements.sort(key=lambda entry: entry["population"], reverse=True)
    if args.min_population is None:
        settlements = settlements[:10]
    else:
        settlements = [entry for entry in settlements if entry["population"] >= args.min_population]

    if not settlements:
        raise ValueError("После отбора не осталось населённых пунктов.")
    if any(not entry["name"] or entry["population"] < 0 for entry in settlements):
        raise ValueError("У каждого выбранного пункта должны быть название и корректная численность.")
    if len({entry["id"] for entry in settlements}) != len(settlements):
        raise ValueError("В выбранных данных есть повторяющиеся идентификаторы.")

    if args.settlements_csv is None:
        fill_coordinates(settlements, boundary, settlement_areas, use_russian_labels=args.region_id == "crimea")
    elif any(not entry["id"] for entry in settlements):
        raise ValueError("В CSV у каждого выбранного пункта должен быть id.")

    for entry in settlements:
        area = settlement_areas.get(entry["id"], boundary)
        if not (
            -180 <= entry["longitude"] <= 180
            and -90 <= entry["latitude"] <= 90
            and area.covers(Point(entry["longitude"], entry["latitude"]))
        ):
            raise ValueError(f"Некорректные координаты пункта «{entry['name']}».")

    return settlements


def write_files(files):
    serialized = {
        path: json.dumps(
            data, ensure_ascii=False, allow_nan=False,
            indent=2 if path.suffix == ".json" else None,
            separators=None if path.suffix == ".json" else (",", ":"),
        ) + "\n"
        for path, data in files.items()
    }
    created = []
    try:
        for path, content in serialized.items():
            with path.open("x", encoding="utf-8") as file:
                created.append(path)
                file.write(content)
    except OSError:
        for path in created:
            path.unlink(missing_ok=True)
        raise


def parse_arguments():
    parser = argparse.ArgumentParser(description="Собрать три файла для карты региона «Контуров».")
    parser.add_argument("region_id", help="Идентификатор региона в проекте, например ru-mur")
    parser.add_argument("osm_id", help="Номер отношения региона в OpenStreetMap")
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--citypopulation", help="Имя региональной страницы, например murmansk")
    source.add_argument("--settlements-csv", type=Path, help="Свой CSV с населением и координатами")
    parser.add_argument("--min-population", type=int, help="Нижний порог для малонаселённого региона")
    parser.add_argument("--include-urban-settlements", action="store_true", help="Включить посёлки городского типа из CityPopulation")
    parser.add_argument("--district-ids", nargs="+", help="Номера районов OSM, если список нужно задать явно")
    parser.add_argument("--district-level", help="Уровень границ районов в OSM, если нужен свой уровень")
    parser.add_argument("--iso-code", help="Код ISO выбранного отношения, если идентификатор проекта отличается")
    parser.add_argument("--include-uncovered-area", action="store_true", help="Добавить в общий контур проверенную территорию вне районов")
    parser.add_argument("--output-dir", type=Path, default=PROJECT_ROOT / "backend" / "data")
    args = parser.parse_args()

    if not re.fullmatch(r"[a-z][a-z0-9-]*", args.region_id):
        parser.error("Укажи идентификатор региона из каталога, например ru-mur.")
    if not all(re.fullmatch(r"[1-9][0-9]*", value) for value in [args.osm_id, *(args.district_ids or [])]):
        parser.error("Номера отношений OpenStreetMap должны быть положительными целыми числами.")
    if args.citypopulation and not re.fullmatch(r"[a-z0-9-]+", args.citypopulation):
        parser.error("Передай имя страницы CityPopulation, например murmansk.")
    if args.min_population is not None and args.min_population < 0:
        parser.error("Порог населения должен быть неотрицательным.")

    return args


def main():
    args = parse_arguments()
    base = args.output_dir / args.region_id
    boundary_path = base.with_name(f"{args.region_id}-boundary.geojson")
    districts_path = base.with_name(f"{args.region_id}-districts.geojson")
    settlements_path = base.with_name(f"{args.region_id}-settlements.json")
    for path in (boundary_path, districts_path, settlements_path):
        if path.exists():
            raise ValueError(f"Файл уже существует. Для новой выгрузки укажи --output-dir: {path}")

    boundary, districts, settlement_areas = build_districts(args)
    settlements = (
        choose_settlements(args, boundary, settlement_areas)
        if args.citypopulation or args.settlements_csv else []
    )
    args.output_dir.mkdir(parents=True, exist_ok=True)
    write_files({
        boundary_path: mapping(boundary),
        districts_path: districts,
        settlements_path: settlements,
    })

    print(f"Сохранено в {args.output_dir.resolve()}")
    print(f"Муниципальных образований: {len(districts['features'])}. Населённых пунктов: {len(settlements)}.")
    west, south, east, north = boundary.bounds
    if east - west > 180:
        print("Карта пересекает 180-й меридиан. Команда sync_local_map рассчитает область просмотра.")
    else:
        print(f"Область просмотра для Django: [[{west:.5f}, {north:.5f}], [{east:.5f}, {south:.5f}]]")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, ElementTree.ParseError, GEOSException) as error:
        print(f"Ошибка подготовки карты: {error}", file=sys.stderr)
        raise SystemExit(1)
