import { useLayoutEffect, useRef, useState } from 'react'
import trainingMap from '../data/training-map.json'
import './MapPreview.css'
import './RegionMap.css'

const { width, height, shapes } = trainingMap
const borders = shapes.map((shape) => shape.path).join(' ')
const markerRegionIds = new Set(['sevastopol', 'ru-mow', 'ru-spe'])

export default function RegionMap({ regions, selectedId, hintRegionId, solved, onSelect }) {
  const [zoom, setZoom] = useState(1)
  const viewportRef = useRef(null)
  const centerRef = useRef(null)
  const dragRef = useRef(null)

  const regionsById = new Map(regions.map((region) => [region.id, region]))
  const activeShapes = shapes.filter((shape) => regionsById.has(shape.id))
  const markerShapes = activeShapes.filter((shape) => markerRegionIds.has(shape.id))

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const center = centerRef.current

    if (!center) return

    viewport.scrollLeft = center.x * viewport.scrollWidth - viewport.clientWidth / 2
    viewport.scrollTop = center.y * viewport.scrollHeight - viewport.clientHeight / 2
    centerRef.current = null
  }, [zoom])

  useLayoutEffect(() => {
    if (!hintRegionId) return

    const shape = shapes.find((item) => item.id === hintRegionId)
    if (!shape) return

    const viewport = viewportRef.current
    viewport.scrollLeft = shape.x / width * viewport.scrollWidth - viewport.clientWidth / 2
    viewport.scrollTop = shape.y / height * viewport.scrollHeight - viewport.clientHeight / 2
  }, [hintRegionId])

  function changeZoom(nextZoom) {
    const viewport = viewportRef.current

    centerRef.current = {
      x: (viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth,
      y: (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight,
    }

    setZoom(nextZoom)
  }

  function startDrag(event) {
    if (
      zoom === 1 ||
      event.pointerType !== 'mouse' ||
      event.button !== 0 ||
      !event.target.closest('svg') ||
      event.target.closest('path')
    ) return

    const viewport = event.currentTarget

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scrollLeft: viewport.scrollLeft,
      scrollTop: viewport.scrollTop,
    }

    viewport.setPointerCapture(event.pointerId)
    event.preventDefault()
  }

  function moveDrag(event) {
    const drag = dragRef.current

    if (drag?.pointerId !== event.pointerId) return

    const viewport = event.currentTarget

    viewport.scrollLeft = drag.scrollLeft - (event.clientX - drag.startX)
    viewport.scrollTop = drag.scrollTop - (event.clientY - drag.startY)
  }

  function endDrag(event) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null
    }
  }

  function selectByKey(event, id) {
    if (event.key !== 'Enter' && event.key !== ' ') return

    event.preventDefault()
    if (!event.repeat && !solved) onSelect(id)
  }

  function resultFor(id) {
    if (id === selectedId) return solved ? 'correct' : 'wrong'
    if (id === hintRegionId) return 'hint'
    return undefined
  }

  return (
    <figure className="map-preview">
      <div className="training-map-body">
        <div className="training-map-toolbar" role="group" aria-label="Масштаб карты">
          <button
            className="button button-secondary"
            type="button"
            aria-label="Уменьшить карту"
            disabled={zoom === 1}
            onClick={() => changeZoom(zoom - 0.5)}
          >
            −
          </button>

          <output>{zoom * 100}%</output>

          <button
            className="button button-secondary"
            type="button"
            aria-label="Увеличить карту"
            disabled={zoom === 6}
            onClick={() => changeZoom(zoom + 0.5)}
          >
            +
          </button>

          <button
            className="button button-secondary"
            type="button"
            disabled={zoom === 1}
            onClick={() => changeZoom(1)}
          >
            Сбросить
          </button>
        </div>

        <div
          ref={viewportRef}
          className="training-map-viewport"
          data-zoomed={zoom > 1}
          role="region"
          aria-label="Игровая карта"
          tabIndex={0}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onLostPointerCapture={endDrag}
        >
          <div className="training-map-stage" style={{ width: `${zoom * 100}%` }}>
            <svg
              viewBox={`0 0 ${width} ${height}`}
              width={width}
              height={height}
              role="group"
              aria-label="Контуры регионов"
            >
              <image
                href={import.meta.env.BASE_URL + 'maps/russia.svg'}
                width={width}
                height={height}
                aria-hidden="true"
              />

              <path
                d={borders}
                fill="none"
                stroke="#698c70"
                strokeWidth={0.75}
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
                aria-hidden="true"
              />

              {activeShapes.map((shape) => {
                const hasMarker = markerRegionIds.has(shape.id)
                const region = regionsById.get(shape.id)

                return (
                  <path
                    key={shape.id}
                    className="training-map-shape"
                    d={shape.path}
                    fillRule="evenodd"
                    data-result={resultFor(shape.id)}
                    aria-hidden={hasMarker}
                    role={hasMarker ? undefined : 'button'}
                    tabIndex={hasMarker ? undefined : 0}
                    aria-label={hasMarker ? undefined : `Выбрать регион: ${region.name}`}
                    aria-disabled={hasMarker ? undefined : solved}
                    onClick={() => onSelect(shape.id)}
                    onKeyDown={(event) => selectByKey(event, shape.id)}
                  />
                )
              })}

              <image
                href={import.meta.env.BASE_URL + 'maps/water.svg'}
                width={width}
                height={height}
                pointerEvents="none"
                aria-hidden="true"
              />
            </svg>

            {markerShapes.map((shape) => {
              const region = regionsById.get(shape.id)

              return (
                <button
                  key={shape.id}
                  className="training-map-point"
                  type="button"
                  aria-label={`Выбрать регион: ${region.name}`}
                  aria-disabled={solved}
                  data-result={resultFor(shape.id)}
                  style={{
                    left: `${shape.x / width * 100}%`,
                    top: `${shape.y / height * 100}%`,
                  }}
                  onClick={() => onSelect(shape.id)}
                />
              )
            })}
          </div>
        </div>
      </div>

      <figcaption>
        {shapes.length} контуров · В раунде {activeShapes.length} · Natural Earth
      </figcaption>
    </figure>
  )
}
