import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import LocalMapActivity from '../components/LocalMapActivity.jsx'
import { ResultSave } from '../components/TrainingResultSave.jsx'
import { useCustomTests } from '../hooks/useCustomTests.js'
import { useLocalMap } from '../hooks/useLocalMap.js'
import { customTestModeLabels } from '../utils/customTestsApi.js'
import { saveCustomTestResult } from '../utils/trainingResultsApi.js'
import NotFoundPage from './NotFoundPage.jsx'
import './CustomTests.css'

export function CustomTestsListPage() {
  const { data, status, retry } = useCustomTests()

  return (
    <section className="custom-tests custom-tests-list-page">
      <div className="page-heading">
        <h1>Тесты по регионам</h1>
        {data?.canCreate && <Link className="button button-primary" to="/tests/new">Создать тест</Link>}
      </div>
      <CustomTestLoadStatus status={status} retry={retry} />
      {data && (
        <>
          {data.canCreate ? (
            <section>
              <h2>Мои тесты</h2>
              <TestList tests={data.tests.filter((test) => test.isOwner)} emptyText="У тебя пока нет своих тестов." />
            </section>
          ) : <p><Link to="/account">Войди</Link>, чтобы создать свой тест.</p>}
          <section>
            <h2>Общие тесты</h2>
            <TestList tests={data.tests.filter((test) => !test.isOwner)} emptyText="Пока нет общих тестов от других авторов." />
          </section>
        </>
      )}
    </section>
  )
}

function TestList({ tests, emptyText }) {
  if (!tests.length) return <p className="custom-test-empty">{emptyText}</p>

  return (
    <ul className="custom-test-list">
      {tests.map((test) => (
        <li key={test.id}>
          <Link className="custom-test-card" to={`/tests/${test.id}`} aria-labelledby={`test-title-${test.id}`}>
            <div className="custom-test-card-meta">
              <span className="custom-test-mode">{customTestModeLabels[test.mode]}</span>
              <span>Регионов — {test.regionCount}</span>
            </div>
            <h3 id={`test-title-${test.id}`}>{test.title}</h3>
            <div className="custom-test-card-footer">
              <span>
                {test.isOwner
                  ? (test.isPublic ? 'Опубликован' : 'Личный')
                  : `Автор — ${test.author}`}
              </span>
              <span className="custom-test-card-arrow" aria-hidden="true">→</span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function CustomTestLoadStatus({ status, retry }) {
  if (status === 'loading') return <p role="status">Загружаем тесты…</p>
  if (status === 'error') {
    return (
      <div className="notice">
        <p role="alert">Не удалось загрузить тесты.</p>
        <button className="button button-secondary" type="button" onClick={retry}>Повторить загрузку</button>
      </div>
    )
  }
  return null
}

export function CustomTestPage() {
  const { testId } = useParams()
  const { data: test, status, retry } = useCustomTests(testId)

  if (status === 'not-found') return <NotFoundPage />

  return (
    <section className="custom-tests">
      <Link className="text-link" to="/tests">К списку тестов</Link>
      <CustomTestLoadStatus status={status} retry={retry} />
      {test && <TestRun key={test.id} test={test} />}
    </section>
  )
}

function TestRun({ test }) {
  const [run, setRun] = useState(null)
  const results = run?.scores ?? null
  const index = results?.length
  const region = test.regions[index]

  function start() {
    setRun({ submissionId: crypto.randomUUID(), scores: [] })
  }

  function record(score) {
    setRun((previous) => previous.scores.length === index
      ? { ...previous, scores: [...previous.scores, score] }
      : previous)
  }

  return (
    <>
      <h1>{test.title}</h1>
      <p>{customTestModeLabels[test.mode]}</p>
      {results === null ? (
        <>
          <ol className="custom-test-plan">
            {test.regions.map(({ id, name, available }) => (
              <li key={id}>{name}{!available && ' · Карта недоступна'}</li>
            ))}
          </ol>
          {test.regions.some((item) => item.available) && (
            <button type="button" className="button button-primary" onClick={start}>
              Начать тест
            </button>
          )}
          {test.isOwner && <Link className="custom-test-edit-link" to={`/tests/${test.id}/edit`}>Изменить тест</Link>}
        </>
      ) : region ? (
        <div className="custom-test-stage">
          <p>Регион {index + 1} из {test.regions.length}</p>
          <h2>{region.name}</h2>
          {region.available ? (
            <TestRound
              key={region.id}
              region={region}
              mode={test.mode}
              proceedLabel={index + 1 < test.regions.length ? 'Следующий регион' : 'Посмотреть итог теста'}
              onComplete={record}
            />
          ) : <UnavailableRound onSkip={() => record(null)} />}
        </div>
      ) : (
        <TestSummary key={run.submissionId} test={test} run={run} onRestart={start} />
      )}
    </>
  )
}

function TestRound({ region, mode, proceedLabel, onComplete }) {
  const { status, data, retry } = useLocalMap(region.id)
  if (status === 'loading') return <p role="status">Загружаем карту…</p>
  if (status === 'error' || status === 'not-found') {
    return <UnavailableRound onSkip={() => onComplete(null)} retry={status === 'error' ? retry : null} />
  }
  const questions = mode === 'cities' ? data.settlements : data.districts
  if (!questions.length) {
    return <UnavailableRound onSkip={() => onComplete(null)} message="В этом режиме у региона пока нет вопросов." />
  }

  return (
    <LocalMapActivity
      {...data}
      fixedMode={mode}
      renderRoundResult={(score) => (
        <button className="button button-primary" type="button" onClick={() => onComplete(score)}>
          {proceedLabel}
        </button>
      )}
    />
  )
}

function UnavailableRound({ onSkip, retry, message = 'Карта региона недоступна.' }) {
  return (
    <div className="notice">
      <p role="status">{message}</p>
      <div className="custom-test-actions">
        {retry && <button className="button button-secondary" type="button" onClick={retry}>Повторить загрузку</button>}
        <button className="button button-secondary" type="button" onClick={onSkip}>Пропустить регион</button>
      </div>
    </div>
  )
}

function TestSummary({ test, run, onRestart }) {
  const result = useMemo(() => ({
    testId: test.id,
    mode: test.mode,
    submissionId: run.submissionId,
    scores: test.regions.map(({ id }, index) => ({
      regionId: id,
      total: run.scores[index]?.total ?? 0,
      firstTryCount: run.scores[index]?.firstTryCount ?? 0,
    })),
  }), [test, run])
  const total = result.scores.reduce((sum, score) => sum + score.total, 0)
  const firstTry = result.scores.reduce((sum, score) => sum + score.firstTryCount, 0)

  return (
    <div className="content-card custom-test-stage">
      <h2>Тест завершён</h2>
      <p>{total ? `С первой попытки — ${firstTry} из ${total}.` : 'Все регионы были пропущены.'}</p>
      <ol className="custom-test-plan">
        {test.regions.map(({ id, name }, index) => {
          const score = run.scores[index]
          return (
            <li key={id}>{name} — {score ? `${score.firstTryCount} из ${score.total}` : 'регион пропущен'}</li>
          )
        })}
      </ol>
      {total > 0 && (
        <ResultSave
          result={result}
          save={saveCustomTestResult}
          savedMessage="Тест сохранён."
          guestMessage="перед прохождением, чтобы тест попал в историю."
        />
      )}
      <button className="button button-primary" type="button" onClick={onRestart}>Пройти ещё раз</button>
    </div>
  )
}
