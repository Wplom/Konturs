import { Link, useParams } from 'react-router-dom'
import LocalMapActivity from '../components/LocalMapActivity.jsx'
import { useLocalMap } from '../hooks/useLocalMap.js'
import NotFoundPage from './NotFoundPage.jsx'

export default function LocalMapPage() {
  const { regionId } = useParams()

  return <RegionLocalMap key={regionId} regionId={regionId} />
}

function RegionLocalMap({ regionId }) {
  const result = useLocalMap(regionId)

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
          <button className="button button-secondary" type="button" onClick={result.retry}>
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
