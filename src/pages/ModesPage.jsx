import ModeCards from '../components/ModeCards';

export default function ModesPage() {
  return (
    <section>
      <div className="page-heading">
        <h1>Выбери режим</h1>
        <p>Потренируйся на карте России или выбери регион для тренировки по городам и районам.</p>
      </div>
      <ModeCards />
    </section>
  );
}
