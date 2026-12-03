import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useRegions } from '../hooks/useRegions.js'
import './Regions.css'

export default function RegionsPage() {
  const { regions, status } = useRegions()
  const [search, setSearch] = useState('')

  const query = search.trim().toLowerCase()
  const filteredRegions = regions.filter((region) =>
    region.name.toLowerCase().includes(query),
  )

  return (
    <section>
      <h1 className="regions-title">Каталог регионов</h1>

      {status === 'loading' && (
        <p className="region-notice" role="status">Загружаем регионы…</p>
      )}

      {status === 'error' && (
        <p className="region-notice" role="alert">
          Не удалось загрузить список регионов.
        </p>
      )}

      {status === 'ready' && regions.length === 0 && (
        <p className="region-notice">Список регионов пуст.</p>
      )}

      {status === 'ready' && regions.length > 0 && (
        <>
          <div className="region-search">
            <label htmlFor="region-search">Название региона</label>
            <input
              id="region-search"
              type="search"
              placeholder="Например, Карелия"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          {filteredRegions.length === 0 && (
            <p className="region-notice" role="status">
              По этому запросу регионы не найдены.
            </p>
          )}

          {filteredRegions.length > 0 && (
            <ul className="region-grid">
              {filteredRegions.map((region) => (
                <li key={region.id}>
                  <Link className="region-card" to={`/regions/${region.id}`}>
                    {region.flag && (
                      <img
                        className="region-card-flag"
                        src={import.meta.env.BASE_URL + region.flag}
                        alt=""
                      />
                    )}
                    <h2>{region.name}</h2>
                    <p>Административный центр — {region.capital}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}