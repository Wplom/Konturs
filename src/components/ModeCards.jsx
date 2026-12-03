import { Link } from 'react-router-dom'
import './ModeCards.css'

const modes = [
  {
    id: 'name',
    title: 'По названию',
    description: 'Прочитай название и найди регион на карте.',
  },
  {
    id: 'flag',
    title: 'По флагу',
    description: 'Узнай регион по его флагу.',
  },
  {
    id: 'capital',
    title: 'По административному центру',
    description: 'Определи, к какому региону относится город.',
  },
]

export default function ModeCards() {
  return (
    <ul className="mode-grid">
      {modes.map((mode) => (
        <li key={mode.id}>
          <Link className="mode-card" to={`/play/${mode.id}`}>
            <strong className="mode-title">{mode.title}</strong>
            <p>{mode.description}</p>
          </Link>
        </li>
      ))}
    </ul>
  )
}