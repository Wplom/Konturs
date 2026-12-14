import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import LocalMapActivity from '../components/LocalMapActivity.jsx'
import NotFoundPage from './NotFoundPage.jsx'

export default function LocalMapPage() {
  const { regionId } = useParams()

  return <RegionLocalMap key={regionId} regionId={regionId} />
}

function RegionLocalMap({ regionId }) {
  const [result, setResult] = useState({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadLocalMap() {
      try {
        const response = await fetch(`/api/regions/${regionId}/local-map/`, {
          signal: controller.signal,
        })

        if (response.status === 404) {
          if (!controller.signal.aborted) setResult({ status: 'not-found' })
          return
        }

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const data = await response.json()

        if (
          data?.region?.id !== regionId ||
          !data.region.name ||
          !Array.isArray(data.region.bounds) ||
          !Array.isArray(data.region.populationSources) ||
          !['Polygon', 'MultiPolygon'].includes(data.boundary?.type) ||
          !Array.isArray(data.districts) ||
          !Array.isArray(data.settlements)
        ) {
          throw new Error('Неожиданный формат карты региона')
        }

        if (!controller.signal.aborted) {
          setResult({ status: 'ready', data })
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({ status: 'error' })
        }
      }
    }

    loadLocalMap()
    return () => controller.abort()
  }, [attempt, regionId])

  function retry() {
    setResult({ status: 'loading' })
    setAttempt((previous) => previous + 1)
  }

  if (result.status === 'not-found') return <NotFoundPage />

  return (
    <section>
      <Link className="text-link" to={`/regions/${regionId}`}>В карточку региона</Link>

      <h1>{result.data ? `Карта региона — ${result.data.region.name}` : 'Карта региона'}</h1>

      {result.status === 'loading' && (
        <p role="status">Загружаем данные карты…</p>
      )}

      {result.status === 'error' && (
        <div className="region-notice">
          <p role="alert">Не удалось загрузить данные карты. Проверь, запущен ли Django.</p>
          <button className="button button-secondary" type="button" onClick={retry}>
            Повторить загрузку
          </button>
        </div>
      )}

      {result.status === 'ready' && (
        <LocalMapActivity
          region={result.data.region}
          boundary={result.data.boundary}
          districts={result.data.districts}
          settlements={result.data.settlements}
        />
      )}
    </section>
  )
}
