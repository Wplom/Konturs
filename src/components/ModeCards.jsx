import { Link } from 'react-router-dom';
import { modes } from '../utils/modes';
import './ModeCardsLayout.css';

export default function ModeCards() {
  return (
    <ul className="mode-cards">
      {modes.map(({ id, title, description, to, icon = id }) => (
        <li key={id}>
          <Link className="mode-card" to={to ?? `/play/${id}`}>
            <span className={`mode-icon mode-icon-${icon}`} aria-hidden="true">
              {id === 'name' ? 'Аа' : ''}
            </span>
            <strong className="mode-title">{title}</strong>
            <p>{description}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
