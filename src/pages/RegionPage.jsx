import { Link, useLocation, useParams } from 'react-router-dom'
import { useCatalogSession } from '../hooks/useCatalogSession.js'
import { useRegions } from '../hooks/useRegions.js'
import NotFoundPage from './NotFoundPage.jsx'
import './RegionPage.css'

export default function RegionPage() {
  const { regionId } = useParams()
  const { regions, status, retry } = useRegions({ regionId })
  const { session } = useCatalogSession()
  const { state } = useLocation()

  if (status === 'loading') {
    return <p className="region-notice" role="status">Загружаем регионы…</p>
  }

  if (status === 'error') {
    return (
      <div className="region-notice">
        <p role="alert">Не удалось загрузить список регионов.</p>
        <button className="button button-secondary" type="button" onClick={retry}>
          Повторить загрузку
        </button>
      </div>
    )
  }

  const region = regions.find((item) => item.id === regionId)

  if (!region) return <NotFoundPage />

  const associations = [
    ['Контур', region.associations?.name],
    ['Флаг', region.associations?.flag],
    ['Административный центр', region.associations?.capital],
  ].filter(([, text]) => text)

  return (
    <article>
      <Link className="text-link" to="/regions">В каталог</Link>

      <div className="page-heading">
        <h1>{region.name}</h1>
        {state?.mapSaved && <p role="status">Карта сохранена и доступна для тренировок.</p>}

        <div className="region-detail-actions">
          {region.hasLocalMap && (
            <Link className="button button-secondary" to={`/regions/${region.id}/map`}>
              Открыть карту региона
            </Link>
          )}
          {session?.permissions?.importLocalMap && (
            <Link className="button button-secondary" to={`/regions/${region.id}/map/import`}>
              {region.hasLocalMap ? 'Обновить карту' : 'Добавить карту городов и районов'}
            </Link>
          )}
          {session?.permissions?.changeRegion && (
            <Link className="button button-secondary" to={`/regions/${region.id}/edit`}>
              Изменить регион
            </Link>
          )}
          {session?.permissions?.deleteRegion && (
            <Link className="button button-secondary region-delete-link" to={`/regions/${region.id}/delete`}>
              Удалить регион
            </Link>
          )}
        </div>
      </div>

      <section>
        {region.flag && (
          <>
            <h2>Флаг</h2>
            <figure>
              <img
                src={import.meta.env.BASE_URL + region.flag}
                alt={`Флаг региона «${region.name}»`}
                width={240}
              />
              {region.flagSource && (
                <figcaption>
                  <a href={region.flagSource}>Источник изображения</a>
                </figcaption>
              )}
            </figure>
          </>
        )}

        <dl className="region-detail-capital">
          <dt>Административный центр</dt>
          <dd>— {region.capital}</dd>
        </dl>
      </section>

      {associations.length > 0 && (
        <section className="region-detail-associations">
          <h2>Ассоциации</h2>
          {associations.map(([label, text]) => (
            <div key={label}>
              <h3>{label}</h3>
              <p>{text}</p>
            </div>
          ))}
        </section>
      )}
    </article>
  )
}
