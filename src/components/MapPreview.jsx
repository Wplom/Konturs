import './MapPreview.css'

export default function MapPreview() {
  return (
    <figure className="map-preview">
      <img
        src={import.meta.env.BASE_URL + 'maps/russia.svg'}
        alt="Обзорный контур России"
        width={1300}
        height={551}
      />
      <figcaption>Обзорная карта · Natural Earth</figcaption>
    </figure>
  )
}