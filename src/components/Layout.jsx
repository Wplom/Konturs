import { Link, NavLink, Outlet } from 'react-router-dom';
import './LayoutHeader.css';

export default function Layout() {
  return (
    <>
      <a className="skip-link" href="#main">К содержанию</a>
      <header className="site-header">
        <div className="site-width header-content">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden="true" />
            Контуры
          </Link>
          <nav className="header-nav" aria-label="Основная навигация">
            <NavLink to="/play">Тренировка</NavLink>
            <NavLink to="/regions">Каталог</NavLink>
            <NavLink to="/tests">Тесты</NavLink>
            <NavLink to="/about">О проекте</NavLink>
            <NavLink to="/account">Аккаунт</NavLink>
          </nav>
        </div>
      </header>
      <main id="main" className="site-width site-main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="site-width footer-content">
          <span>Контуры · Географический тренажёр</span>
          <Link to="/about">Источники данных</Link>
        </div>
      </footer>
    </>
  );
}
