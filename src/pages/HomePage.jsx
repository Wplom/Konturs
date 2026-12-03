import { Link } from 'react-router-dom'
import MapPreview from '../components/MapPreview.jsx'
import ModeCards from '../components/ModeCards.jsx'

export default function HomePage() {
  return (
    <>
      <section className="hero map-layout">
        <div className="hero-content">
          <h1>
            Изучай регионы <span>России</span>
          </h1>
          <p>
            Три способа проверить себя на карте и короткие ассоциации,
            чтобы запомнить регионы.
          </p>

          <div className="actions">
            <Link to="/play" className="button button-primary">
              Выбрать режим
            </Link>
            <Link to="/regions" className="button button-secondary">
              Каталог регионов
            </Link>
          </div>
        </div>

        <MapPreview />
      </section>

      <section className="home-modes">
        <h2 id="home-modes-title">Режимы тренировки</h2>
        <ModeCards />
      </section>
    </>
  )
}