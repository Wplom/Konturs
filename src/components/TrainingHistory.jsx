import { useEffect, useState } from 'react'
import { loadTrainingHistory } from '../utils/trainingResultsApi.js'

const formatDate = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export default function TrainingHistory() {
  const [history, setHistory] = useState(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    loadTrainingHistory(controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setHistory(rows)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })

    return () => controller.abort()
  }, [attempt])

  function retry() {
    setError(false)
    setAttempt((previous) => previous + 1)
  }

  return (
    <section className="content-card account-card" aria-labelledby="training-history">
      <h2 id="training-history">История тренировок</h2>

      {error && (
        <div className="notice">
          <p role="alert">Не удалось загрузить историю.</p>
          <button className="button button-secondary" type="button" onClick={retry}>Повторить загрузку</button>
        </div>
      )}
      {!error && history === null && <p role="status">Загружаем историю…</p>}
      {history?.length === 0 && <p>Пока нет сохранённых раундов.</p>}
      {history?.length > 0 && (
        <ol>
          {history.map((result) => (
            <li key={result.id}>
              <strong>{result.regionName} · {result.modeLabel}</strong>
              <br />
              {result.firstTryCount} из {result.total} с первой попытки ·{' '}
              <time dateTime={result.finishedAt}>{formatDate.format(new Date(result.finishedAt))}</time>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
