import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCatalogSession } from '../hooks/useCatalogSession';
import { useRegions } from '../hooks/useRegions';
import './RegionsCatalog.css';

export default function RegionsPage() {
  const [search, setSearch] = useState('');
  const { regions, status, retry } = useRegions();
  const { session } = useCatalogSession();
  const query = search.trim().toLocaleLowerCase('ru');
  const filteredRegions = regions.filter((region) =>
    region.name.toLocaleLowerCase('ru').includes(query),
  );

  return (
    <section className="regions-catalog">
      <div className="page-heading">
        <h1>Каталог регионов</h1>
        <p>Чтобы сыграть по районам или городам, выбери регион и нажми «Открыть карту региона» в его карточке, если карта доступна.</p>
        {session?.permissions?.addRegion && (
          <Link className="button button-primary" to="/regions/manage/add">
            Добавить регион
          </Link>
        )}
      </div>
      {status === 'loading' && (
        <p className="notice" role="status">Загружаем регионы…</p>
      )}
      {status === 'error' && (
        <div className="notice">
          <p role="alert">Не удалось загрузить список регионов.</p>
          <button className="button button-secondary" type="button" onClick={retry}>
            Повторить загрузку
          </button>
        </div>
      )}
      {status === 'ready' && (
        <>
          <label className="search-field">
            Название региона
            <input
              type="search"
              value={search}
              placeholder="Например, Карелия"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          {filteredRegions.length ? (
            <ul className="region-grid">
              {filteredRegions.map((region) => (
                <li key={region.id}>
                  <Link className="region-card" to={`/regions/${region.id}`}>
                    {region.flag && (
                      <img
                        className="region-flag"
                        src={import.meta.env.BASE_URL + region.flag}
                        alt={`Флаг региона «${region.name}»`}
                      />
                    )}
                    <h2>{region.name}</h2>
                    <p>{region.capital}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="notice" role="status">
              {regions.length ? 'По этому запросу регионы не найдены.' : 'Список регионов пуст.'}
            </p>
          )}
        </>
      )}
    </section>
  );
}
