import { useLayoutEffect, useRef, useState } from 'react'
import trainingMap from '../data/training-map.json'
import './MapPreview.css'
import './RegionMap.css'

export default function RegionMap({ regions, selectedId, solved, onSelect }) {
  const [zoom, setZoom] = useState(1)
  const viewportRef = useRef(null)
  const centerRef = useRef(null)
  const dragRef = useRef(null)

  const { width, height, shapes } = trainingMap
  const activeShapes = shapes.filter((shape) =>
    regions.some((region) => region.id === shape.id),
  )

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const center = centerRef.current

    if (!center) return

    viewport.scrollLeft =
      center.x * viewport.scrollWidth - viewport.clientWidth / 2
    viewport.scrollTop =
      center.y * viewport.scrollHeight - viewport.clientHeight / 2
    centerRef.current = null
  }, [zoom])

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

  function resultFor(id) {
    if (id !== selectedId) return undefined
    return solved ? 'correct' : 'wrong'
  }

  return (
    <figure className="map-preview">
      <div className="training-map-body">
        <div className="training-map-toolbar" aria-label="Масштаб карты">
          <button
            className="button button-secondary"
            type="button"
            disabled={zoom === 1}
            onClick={() => changeZoom(zoom - 0.5)}
          >
            −
          </button>

          <output>{zoom * 100}%</output>
          

          <button
            className="button button-secondary"
            type="button"
            disabled={zoom === 3}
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
              aria-hidden="true"
            >
              
              <image
                href={import.meta.env.BASE_URL + 'maps/russia.svg'}
                width={width}
                height={height}
              />

              {activeShapes.map((shape) => (
                <path
                  key={shape.id}
                  className="training-map-shape"
                  d={shape.path}
                  fillRule="evenodd"
                  data-result={resultFor(shape.id)}
                  onClick={() => onSelect(shape.id)}
                />
              ))}
            </svg>

            {activeShapes.map((shape) => {
              const region = regions.find((item) => item.id === shape.id)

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

      <figcaption>Учебная карта · Natural Earth</figcaption>
    </figure>
  )
}