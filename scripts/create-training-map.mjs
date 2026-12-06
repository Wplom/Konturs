import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { argv } from 'node:process'

const [, , countriesPath, regionsPath, lakesPath, riversPath] = argv

if (!countriesPath || !regionsPath) {
  throw new Error('Укажи пути к файлам GeoJSON Admin 0 и Admin 1.')
}

if (Boolean(lakesPath) !== Boolean(riversPath)) {
  throw new Error('Для слоя воды укажи пути к обоим файлам: lakes и rivers.')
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

function linePath(line) {
  return `M${line.map(project).join('L')}`
}

function polygonPath(geometry) {
  const polygons = geometry.type === 'Polygon'
    ? [geometry.coordinates]
    : geometry.coordinates

  return polygons.flatMap((rings) =>
    rings.map((ring) => `${linePath(ring)}Z`),
  ).join(' ')
}

const waterAreaNames = new Set([
  // Озёра
  'Baikal', 'Ladoga', 'Onega', 'Peipus', 'Pihkva', 'Ilmen',
  'Taymyr', 'Chany', 'Khanka', 'Beloe', 'Teletskoe',
  // Водохранилища
  'Rybinsk', 'Kuybyshev', 'Bratsk', 'Krasnoyarsk', 'Zeya',
  'Tsimlyansk', 'Volgograd', 'Novosibirsk', 'Gorky', 'Kama',
])

const riverNames = new Set([
  'Volga', 'Kama', 'Oka', 'Don', 'Kuban', 'Neva',
  'Severnaya Dvina', 'Pechora', 'Ob', 'Irtysh', 'Yenisey',
  'Angara', 'Lena', 'Kolyma', 'Amur', 'Ural',
])

async function createWaterMap() {
  const lakes = JSON.parse(await readFile(lakesPath, 'utf8'))
  const rivers = JSON.parse(await readFile(riversPath, 'utf8'))

  const lakePaths = lakes.features
    .filter(({ properties }) => waterAreaNames.has(properties.name_en))
    .map(({ geometry }) => polygonPath(geometry))

  const riverPaths = rivers.features
    .filter(({ properties }) => riverNames.has(properties.name_en))
    .flatMap(({ geometry }) =>
      geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates,
    )
    .map(linePath)

  if (lakePaths.length === 0 || riverPaths.length === 0) {
    throw new Error('В исходных данных не найдены озёра или реки для слоя воды.')
  }

  const countryPath = russia.geometry.coordinates
    .map(([outline]) => `${linePath(outline)}Z`)
    .join(' ')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">
  <defs>
    <clipPath id="country">
      <path d="${countryPath}"/>
    </clipPath>
  </defs>
  <path d="${riverPaths.join(' ')}" clip-path="url(#country)" fill="none" stroke="#598eab" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${lakePaths.join(' ')}" fill="#9fcce1" fill-opacity="0.86" fill-rule="evenodd" stroke="#5d94b0" stroke-width="0.5"/>
</svg>
`
}

const demoIds = {
  'RU-TA': 'tatarstan',
  'RU-KR': 'karelia',
  'RU-KGD': 'kaliningrad',
  'RU-BU': 'buryatia',
  'RU-KAM': 'kamchatka',
}

// В этом выпуске коды Москвы и Московской области переставлены.
const correctedCodes = {
  'RUS-2364': 'RU-MOS',
  'RUS-2365': 'RU-MOW',
}

// Коды Крыма и Севастополя в используемой версии Natural Earth.
const additionalIds = {
  'UA-43': 'crimea',
  'UA-40': 'sevastopol',
}

const features = regions.features.filter(({ properties }) => {
  const code = properties.iso_3166_2 ?? ''

  return (
    properties.adm0_a3 === 'RUS' &&
    (/^RU-[A-Z]{2,3}$/.test(code) || Object.hasOwn(additionalIds, code))
  )
})

const shapes = features.map(({ geometry, properties }) => {
  const code = correctedCodes[properties.adm1_code] ?? properties.iso_3166_2
  const id = demoIds[code] ?? additionalIds[code] ?? code.toLowerCase()

  const path = polygonPath(geometry)
  const [x, y] = project([properties.longitude, properties.latitude])

  return { id, path, x, y }
})

const ids = new Set(shapes.map((shape) => shape.id))

if (shapes.length !== 85 || ids.size !== 85) {
  throw new Error(`Ожидалось 85 уникальных контуров. Получено: ${shapes.length} контуров, ${ids.size} уникальных id.`)
}

const waterMap = lakesPath ? await createWaterMap() : null

const folder = new URL('../src/data/', import.meta.url)
await mkdir(folder, { recursive: true })
await writeFile(
  new URL('training-map.json', folder),
  JSON.stringify({ width, height, shapes }),
)
console.log(`Готово: src/data/training-map.json (${shapes.length} контуров)`)

if (waterMap) {
  const mapsFolder = new URL('../public/maps/', import.meta.url)
  await mkdir(mapsFolder, { recursive: true })
  await writeFile(new URL('water.svg', mapsFolder), waterMap)
  console.log('Готово: public/maps/water.svg')
}