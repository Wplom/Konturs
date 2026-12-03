import { Link, NavLink, Outlet } from 'react-router-dom'

export default function Layout() {
  return (
    <>
      <header className="site-header">
        <div className="site-width header-content">
          <Link to="/" className="brand">
            Контуры
          </Link>

          <nav className="site-nav" aria-label="Основная навигация">
            <NavLink to="/play">Тренировка</NavLink>
            <NavLink to="/regions">Каталог</NavLink>
            <NavLink to="/about">О проекте</NavLink>
          </nav>
        </div>
      </header>

      <main className="site-width site-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="site-width footer-content">
          <span>Контуры · Географический тренажёр</span>
          <Link to="/about">Источники данных</Link>
        </div>
      </footer>
    </>
  )
}