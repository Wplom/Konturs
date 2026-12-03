import { Link, useParams } from 'react-router-dom'
import { useRegions } from '../hooks/useRegions.js'
import NotFoundPage from './NotFoundPage.jsx'
import './Regions.css'

export default function RegionPage() {
  const { regionId } = useParams()
  const { regions, status } = useRegions()
  const region = regions.find((item) => item.id === regionId)

  if (status === 'ready' && !region) {
    return <NotFoundPage />
  }

  return (
    <article>
      <Link className="region-back" to="/regions">В каталог</Link>

      {status === 'loading' && (
        <p className="region-notice" role="status">
          Загружаем данные региона…
        </p>
      )}

      {status === 'error' && (
        <p className="region-notice" role="alert">
          Не удалось загрузить данные региона.
        </p>
      )}

      {region && (
        <>
          <h1 className="regions-title">{region.name}</h1>
          

          <div className="region-details">
            <section className="region-panel">
              {region.flag && (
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
              )}

              <dl>
                <dt>Административный центр</dt>
                <dd>{region.capital}</dd>
              </dl>
            </section>

            <section className="region-panel region-association">
              <h2>Ассоциация</h2>
              <p>{region.association}</p>
              <a href={region.associationSource}>Источник факта</a>
            </section>
          </div>
        </>
      )}
    </article>
  )
}