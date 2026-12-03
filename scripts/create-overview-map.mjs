import { mkdir, readFile, writeFile } from 'node:fs/promises'

const inputPath = process.argv[2]

if (!inputPath) {
  throw new Error('Укажи путь к файлу GeoJSON после имени скрипта.')
}

const data = JSON.parse(await readFile(inputPath, 'utf8'))
const russia = data.features.find((feature) => feature.properties.ADM0_A3 === 'RUS')

if (!russia || russia.geometry.type !== 'MultiPolygon') {
  throw new Error('В данных Natural Earth не найден контур России.')
}

const outlines = russia.geometry.coordinates.map(([outline]) =>
  outline.map(([longitude, latitude]) => [
    longitude < 0 ? longitude + 360 : longitude,
    -latitude * 1.7,
  ]),
)

const points = outlines.flat()
const xValues = points.map(([x]) => x)
const yValues = points.map(([, y]) => y)
const left = Math.min(...xValues)
const top = Math.min(...yValues)
const right = Math.max(...xValues)
const bottom = Math.max(...yValues)

const padding = 20
const width = 1300
const scale = (width - 2 * padding) / (right - left)
const height = Math.ceil((bottom - top) * scale + 2 * padding)

const polygons = outlines.map((outline) => {
  const positions = outline.map(([x, y]) => {
    const svgX = ((x - left) * scale + padding).toFixed(1)
    const svgY = ((y - top) * scale + padding).toFixed(1)
    return `${svgX},${svgY}`
  })

  return `    <polygon points="${positions.join(' ')}" />`
})

const svg = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">`,
  '  <g fill="#a2c9a9" stroke="#4f8464" stroke-width="3" stroke-linejoin="round">',
  ...polygons,
  '  </g>',
  '</svg>',
].join('\n')

const outputFolder = new URL('../public/maps/', import.meta.url)
await mkdir(outputFolder, { recursive: true })
await writeFile(new URL('russia.svg', outputFolder), svg)
console.log('Готово: public/maps/russia.svg')