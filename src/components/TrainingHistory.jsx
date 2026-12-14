import { useEffect, useRef, useState } from 'react'
import { loadTrainingHistory } from '../utils/trainingResultsApi.js'
import './TrainingHistory.css'

const formatDate = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export default function TrainingHistory() {
  const [kind, setKind] = useState('rounds')
  const [page, setPage] = useState(1)
  const [history, setHistory] = useState(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const titleRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    loadTrainingHistory(kind, page, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setHistory(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })

    return () => controller.abort()
  }, [kind, page, attempt])

  function retry() {
    setError(false)
    setAttempt((previous) => previous + 1)
  }

  function chooseKind(nextKind) {
    if (kind === nextKind) return
    setHistory(null)
    setError(false)
    setKind(nextKind)
    setPage(1)
  }

  function changePage(nextPage) {
    setHistory(null)
    setError(false)
    setPage(nextPage)
    titleRef.current?.focus()
  }

  return (
    <section className="content-card account-card training-history" aria-labelledby="training-history">
      <h2 id="training-history" ref={titleRef} tabIndex={-1}>История тренировок</h2>

      <div className="training-history-tabs" role="group" aria-label="Вид тренировок">
        <button type="button" aria-pressed={kind === 'rounds'} onClick={() => chooseKind('rounds')}>
          Раунды
        </button>
        <button type="button" aria-pressed={kind === 'tests'} onClick={() => chooseKind('tests')}>
          Пройденные тесты
        </button>
      </div>

      {error && (
        <div className="notice">
          <p role="alert">Не удалось загрузить историю.</p>
          <button className="button button-secondary" type="button" onClick={retry}>Повторить загрузку</button>
        </div>
      )}
      {!error && history === null && <p role="status">Загружаем историю…</p>}
      {history && (
        <>
          <ResultList
            results={history.results}
            emptyText={kind === 'rounds' ? 'Пока нет сохранённых раундов.' : 'Пока нет пройденных тестов.'}
          />
          {history.pageCount > 1 && (
            <nav className="training-history-pagination" aria-label="Страницы истории">
              <button
                type="button"
                className="button button-secondary"
                disabled={history.page === 1}
                onClick={() => changePage(history.page - 1)}
              >
                Назад
              </button>
              <span role="status">Страница {history.page} из {history.pageCount}</span>
              <button
                type="button"
                className="button button-secondary"
                disabled={history.page === history.pageCount}
                onClick={() => changePage(history.page + 1)}
              >
                Далее
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}

function ResultList({ results, emptyText }) {
  if (!results.length) return <p>{emptyText}</p>

  return (
    <ul className="training-history-list">
      {results.map((result) => (
        <li key={result.id} className="training-history-entry">
          <div className="training-history-info">
            <h3>{result.testTitle ?? result.regionName}</h3>
            <p>{result.modeLabel}</p>
            <time dateTime={result.finishedAt}>{formatDate.format(new Date(result.finishedAt))}</time>
          </div>
          <div className="training-history-score">
            <p><strong>{result.firstTryCount}</strong> из {result.total}</p>
            <span>с первой попытки</span>
            <progress value={result.firstTryCount} max={result.total} aria-hidden="true" />
          </div>
          {result.regionScores && (
            <details className="training-history-details">
              <summary>Результаты по регионам</summary>
              <ul>
                {result.regionScores.map((score) => (
                  <li key={score.regionId}>
                    {score.regionName} — {score.total ? `${score.firstTryCount} из ${score.total}` : 'регион пропущен'}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </li>
      ))}
    </ul>
  )
}
