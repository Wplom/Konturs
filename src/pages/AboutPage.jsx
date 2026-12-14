export default function AboutPage() {
  return (
    <article className="prose">
      <div className="page-heading">
        <h1>О проекте</h1>
        <p>«Контуры» — учебный географический тренажёр по регионам России.</p>
      </div>
      <h2>Источники данных</h2>
      <ul>
        <li>
          Обзорный контур страны подготовлен по набору Admin 0, масштаб 1:50 млн,
          версия 5.1.2. <a href="https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/">Набор Natural Earth</a>
        </li>
        <li>
          Подложка для тренировок по городам и районам загружается через JavaScript API.{' '}
          <a href="https://yandex.ru/maps-api/products/js-api">Яндекс Карты</a>
        </li>
        <li>
          Контуры регионов и районов для этих тренировок подготовлены по данным OpenStreetMap.{' '}
          <a href="https://www.openstreetmap.org/copyright">Данные и лицензия OpenStreetMap</a>
        </li>
        <li>
          Данные о численности населения используются для отбора крупнейших городов и населённых пунктов.{' '}
          <a href="https://www.citypopulation.de/">CityPopulation</a>
        </li>
        <li>Флаги взяты с Wikimedia Commons. Страница каждого файла указана в карточке региона.</li>
        <li>Факты для ассоциаций основаны на описаниях объектов Всемирного наследия ЮНЕСКО.</li>
      </ul>
      <h2>Карты в каталоге</h2>
      <p>Тренировки по городам и районам доступны в карточках регионов, где есть кнопка «Открыть карту региона».</p>
    </article>
  );
}
