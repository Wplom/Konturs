export default function RegionStatus({ status, retry }) {
  if (status === 'loading') {
    return <p className="notice" role="status">Загружаем регионы…</p>;
  }

  return (
    <div className="notice">
      <p role="alert">Не удалось загрузить список регионов.</p>
      <button className="button button-secondary" type="button" onClick={retry}>
        Повторить загрузку
      </button>
    </div>
  );
}