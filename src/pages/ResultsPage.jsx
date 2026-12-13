import { Link, useLocation } from 'react-router-dom'
import TrainingResultSave from '../components/TrainingResultSave.jsx'

export default function ResultsPage() {
  const { state } = useLocation()

  return (
    <section>
      <h1>Результаты раунда</h1>

      {state ? (
        <>
          <p>Пройдено вопросов: {state.total}.</p>
          <p>Верных ответов с первой попытки: {state.firstTryCount}.</p>
          <p>Ответов с подсветкой: {state.hintedCount ?? 0}.</p>
          {state.submissionId && (
            <TrainingResultSave
              key={state.submissionId}
              submissionId={state.submissionId}
              mode={state.mode}
              total={state.total}
              firstTryCount={state.firstTryCount}
            />
          )}
        </>
      ) : (
        <p>Пока нет завершённых раундов.</p>
      )}

      <div className="actions">
        {state?.mode && (
          <Link className="button button-primary" to={`/play/${state.mode}`}>
            Сыграть ещё раз
          </Link>
        )}

        <Link className="button button-secondary" to="/play">
          К выбору режима
        </Link>
      </div>
    </section>
  )
}
