import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { argv } from 'node:process'

const [, , countriesPath, regionsPath] = argv

if (!countriesPath || !regionsPath) {
  throw new Error('Укажи пути к файлам GeoJSON Admin 0 и Admin 1.')
}

const countries = JSON.parse(await readFile(countriesPath, 'utf8'))
const regions = JSON.parse(await readFile(regionsPath, 'utf8'))
const russia = countries.features.find((item) => item.properties.ADM0_A3 === 'RUS')

if (!russia || russia.geometry.type !== 'MultiPolygon') {
  throw new Error('В данных Admin 0 не найден контур России.')
}

function toPlane([longitude, latitude]) {
  return [longitude < 0 ? longitude + 360 : longitude, -latitude * 1.7]
}

const points = russia.geometry.coordinates.flatMap(([outline]) =>
  outline.map(toPlane),
)
const xValues = points.map(([x]) => x)
const yValues = points.map(([, y]) => y)
const left = Math.min(...xValues)
const top = Math.min(...yValues)

const padding = 20
const width = 1300
const scale = (width - 2 * padding) / (Math.max(...xValues) - left)
const height = Math.ceil((Math.max(...yValues) - top) * scale + 2 * padding)

function project(point) {
  const [x, y] = toPlane(point)

  return [
    Number(((x - left) * scale + padding).toFixed(1)),
    Number(((y - top) * scale + padding).toFixed(1)),
  ]
}

const codes = {
  tatarstan: 'RU-TA',
  karelia: 'RU-KR',
  kaliningrad: 'RU-KGD',
  buryatia: 'RU-BU',
  kamchatka: 'RU-KAM',
}

const shapes = Object.entries(codes).map(([id, code]) => {
  const feature = regions.features.find((item) =>
    item.properties.iso_3166_2 === code,
  )

  if (!feature) {
    throw new Error(`Не найден контур региона ${id} (${code}).`)
  }

  const { geometry, properties } = feature
  const polygons = geometry.type === 'Polygon'
    ? [geometry.coordinates]
    : geometry.coordinates

  const path = polygons.flatMap((rings) =>
    rings.map((ring) => `M${ring.map(project).join('L')}Z`),
  ).join(' ')

  const [x, y] = project([properties.longitude, properties.latitude])

  return { id, path, x, y }
})

const folder = new URL('../src/data/', import.meta.url)
await mkdir(folder, { recursive: true })
await writeFile(
  new URL('training-map.json', folder),
  JSON.stringify({ width, height, shapes }),
)
console.log('Готово: src/data/training-map.json')