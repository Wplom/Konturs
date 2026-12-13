import * as React from 'react'
import * as ReactDOM from 'react-dom'
import './YandexRegionMap.css'

const apiKey = import.meta.env.VITE_YMAPS_API_KEY?.trim()

const mapMargin = [24, 24, 24, 24]

const customization = [
  {
    tags: { any: ['land', 'landcover'] },
    elements: 'geometry',
    stylers: [{ color: '#edf3e6' }],
  },
  {
    tags: { any: ['water'] },
    elements: 'geometry',
    stylers: [{ color: '#adcfe3' }],
  },
  {
    tags: { any: ['locality'] },
    elements: 'label.text',
    stylers: [{ visibility: 'off' }],
  },
]

const boundaryStyle = {
  fill: '#8eb885',
  fillOpacity: 0.22,
  stroke: [{ color: '#326947', width: 2 }],
  interactive: false,
}

const districtStyle = {
  fill: '#8eb885',
  fillOpacity: 0.06,
  stroke: [{ color: '#4d7b5d', width: 1 }],
  interactive: true,
  cursor: 'pointer',
}

const selectedDistrictStyle = {
  ...districtStyle,
  fill: '#4a9e65',
  fillOpacity: 0.4,
  stroke: [{ color: '#205b3e', width: 2 }],
  zIndex: 1,
}

const incorrectDistrictStyle = {
  ...selectedDistrictStyle,
  fill: '#e17d75',
  stroke: [{ color: '#b63832', width: 2 }],
}

const hintedDistrictStyle = {
  ...selectedDistrictStyle,
  fill: '#ffe486',
  fillOpacity: 0.75,
  stroke: [{ color: '#8e620c', width: 2 }],
  zIndex: 2,
}

const nonInteractiveDistrictStyle = {
  ...districtStyle,
  interactive: false,
  cursor: undefined,
}

let componentsPromise

async function loadYandexComponents() {
  const scriptUrl = new URL('https://api-maps.yandex.ru/v3/')
  scriptUrl.searchParams.set('apikey', apiKey)
  scriptUrl.searchParams.set('lang', 'ru_RU')

  await new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = scriptUrl.href
    script.async = true
    script.onload = resolve
    script.onerror = reject
    document.head.append(script)
  })

  const api = window.ymaps3
  if (!api) throw new Error('JavaScript API Яндекс Карт не загрузился')

  await api.ready

  const { reactify } = await api.import('@yandex/ymaps3-reactify')
  return reactify.bindTo(React, ReactDOM).module(api)
}

export default function YandexRegionMap({ bounds, boundary, districts, settlements, training }) {
  const [components, setComponents] = React.useState(null)
  const [loadError, setLoadError] = React.useState(false)
  const [openedId, setOpenedId] = React.useState(null)
  const [selectedDistrictId, setSelectedDistrictId] = React.useState(null)
  const location = React.useMemo(() => ({ bounds }), [bounds])

  React.useEffect(() => {
    if (!apiKey) return

    let active = true
    const timeout = window.setTimeout(() => setLoadError(true), 20000)

    componentsPromise ??= loadYandexComponents()

    componentsPromise.then(
      (loadedComponents) => {
        if (active) {
          window.clearTimeout(timeout)
          setLoadError(false)
          setComponents(loadedComponents)
        }
      },
      () => {
        if (active) {
          window.clearTimeout(timeout)
          setLoadError(true)
        }
      },
    )

    return () => {
      active = false
      window.clearTimeout(timeout)
    }
  }, [])

  if (!apiKey) {
    return <p role="status">Укажи VITE_YMAPS_API_KEY в .env.local и перезапусти Vite.</p>
  }

  if (loadError) {
    return <p role="alert">Карта Яндекса не загрузилась. Проверь ключ, разрешённый домен и подключение к интернету, затем обнови страницу.</p>
  }

  if (!components) {
    return <p role="status">Загружаем карту Яндекса…</p>
  }

  const {
    YMap,
    YMapDefaultSchemeLayer,
    YMapDefaultFeaturesLayer,
    YMapFeature,
    YMapMarker,
  } = components

  const selectedDistrict = districts.find((district) => district.id === selectedDistrictId)
  const overview = !training
  const districtTraining = training?.mode === 'districts'
  const districtsClickable = overview || districtTraining
  const activeDistrictId = districtTraining ? training.selectedId : selectedDistrictId
  const baseDistrictStyle = districtsClickable ? districtStyle : nonInteractiveDistrictStyle
  const activeDistrictStyle = districtTraining && !training.solved
    ? incorrectDistrictStyle
    : selectedDistrictStyle
  const selectedAnswer = training?.solved ? 'correct' : 'wrong'

  function selectDistrict(id) {
    if (districtTraining) {
      if (!training.locked) training.onSelect(id)
      return
    }

    setSelectedDistrictId(id)
  }

  function selectSettlement(id) {
    if (training) {
      if (!training.locked) training.onSelect(id)
      return
    }

    setOpenedId((previous) => previous === id ? null : id)
  }

  return (
    <figure className="yandex-region-map">
      <div className="yandex-region-map-view">
        <YMap location={location} margin={mapMargin} mode="vector">
          <YMapDefaultSchemeLayer customization={customization} />
          <YMapDefaultFeaturesLayer />
          <YMapFeature geometry={boundary} style={boundaryStyle} />

          {districts.map((district) => {
            const isActive = districtsClickable && district.id === activeDistrictId
            const isHinted = districtTraining && district.id === training.hintId
            const defaultStyle = isHinted ? hintedDistrictStyle : baseDistrictStyle

            return (
              <YMapFeature
                key={district.id}
                id={district.id}
                geometry={district.geometry}
                style={isActive ? activeDistrictStyle : defaultStyle}
                onClick={districtsClickable ? () => selectDistrict(district.id) : undefined}
              />
            )
          })}

          {!districtTraining && settlements.map((settlement, index) => {
            const isSelected = settlement.id === training?.selectedId
            const isHinted = settlement.id === training?.hintId
            const showName = overview
              ? openedId === settlement.id
              : isSelected && training.solved
            const defaultAnswer = isHinted ? 'hint' : 'unanswered'
            const answer = isSelected ? selectedAnswer : defaultAnswer
            const pointLabel = `Точка ${index + 1}${isHinted ? ', подсказка' : ''}`

            return (
              <YMapMarker
                key={settlement.id}
                coordinates={[settlement.longitude, settlement.latitude]}
              >
                <div className="yandex-region-pin">
                  <button
                    className="yandex-region-pin-button"
                    type="button"
                    data-answer={overview ? undefined : answer}
                    aria-label={overview || showName ? settlement.name : pointLabel}
                    aria-expanded={overview ? showName : undefined}
                    aria-disabled={training?.locked}
                    onClick={() => selectSettlement(settlement.id)}
                  />
                  {showName && (
                    <span className="yandex-region-pin-label">{settlement.name}</span>
                  )}
                </div>
              </YMapMarker>
            )
          })}
        </YMap>
      </div>

      {overview && districts.length > 0 && (
        <p role="status">
          {selectedDistrict?.properties.name ?? 'Нажми на район на карте, чтобы увидеть его название.'}
        </p>
      )}

      <figcaption className="yandex-region-map-source">
        Границы и координаты населённых пунктов — ©{' '}
        <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>
      </figcaption>
    </figure>
  )
}
