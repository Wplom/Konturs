import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCatalogSession } from '../hooks/useCatalogSession.js'
import { useCustomTests } from '../hooks/useCustomTests.js'
import { useRegions } from '../hooks/useRegions.js'
import { customTestModeLabels, saveCustomTest } from '../utils/customTestsApi.js'
import { CustomTestLoadStatus } from './CustomTestsPages.jsx'
import './AccountPage.css'
import './CustomTests.css'

export default function CustomTestEditorPage() {
  const { testId } = useParams()
  const { session, error } = useCatalogSession()

  return (
    <section className="custom-test-editor">
      <Link className="text-link" to={testId ? `/tests/${testId}` : '/tests'}>
        {testId ? 'К тесту' : 'К списку тестов'}
      </Link>
      <h1>{testId ? 'Изменить тест' : 'Создать тест'}</h1>
      {error && <p role="alert">Не удалось проверить сессию. Обнови страницу.</p>}
      {!session && !error && <p role="status">Проверяем сессию…</p>}
      {session && !session.user && <p><Link to="/account">Войди</Link>, чтобы сохранять тесты.</p>}
      {session?.user && (
        testId
          ? <ExistingTestForm key={testId} session={session} testId={testId} />
          : <TestForm key="new" session={session} />
      )}
    </section>
  )
}

function ExistingTestForm({ session, testId }) {
  const { data: test, status, retry } = useCustomTests(testId)
  if (status === 'not-found') return <p role="status">Тест не найден.</p>
  if (status !== 'ready') return <CustomTestLoadStatus status={status} retry={retry} />
  if (!test.isOwner) return <p role="alert">Изменить тест может только его автор.</p>
  return <TestForm session={session} test={test} />
}

function TestForm({ session, test }) {
  const { regions, status, retry } = useRegions()
  const [picked, setPicked] = useState(() => test?.regions.map((region) => region.id) ?? [])
  const [mode, setMode] = useState(test?.mode ?? 'cities')
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const navigate = useNavigate()
  const available = regions.filter((region) => region.localModes?.includes(mode) ?? region.hasLocalMap)
  const availableIds = new Set(available.map((region) => region.id))
  const names = new Map(regions.map((region) => [region.id, region.name]))
  const initialNames = new Map(test?.regions.map((region) => [region.id, region.name]))
  const remaining = available.filter((region) => !picked.includes(region.id))
  const query = search.trim().toLocaleLowerCase('ru')
  const matches = remaining.filter((region) => region.name.toLocaleLowerCase('ru').includes(query))

  function moveRegion(index, step) {
    setPicked((previous) => {
      const next = index + step
      if (next < 0 || next >= previous.length) return previous
      const reordered = [...previous]
      const item = reordered[index]
      reordered[index] = reordered[next]
      reordered[next] = item
      return reordered
    })
  }

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSaving(true)
    setSaveError('')
    try {
      const id = await saveCustomTest(test?.id, {
        title: form.get('title'),
        mode,
        isPublic: form.has('public'),
        regionIds: picked,
      }, session.csrfToken)
      navigate(`/tests/${id}`, { replace: true })
    } catch (problem) {
      setSaveError(problem instanceof TypeError ? 'Не удалось связаться с сервером.' : problem.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="content-card account-card" onSubmit={submit}>
      <fieldset className="account-form" disabled={saving}>
        <label>
          Название
          <input name="title" defaultValue={test?.title} maxLength={120} required />
        </label>
        <div className="custom-test-field">
          <label htmlFor="custom-test-mode">Режим</label>
          <select id="custom-test-mode" value={mode} onChange={(event) => setMode(event.target.value)}>
            {Object.entries(customTestModeLabels).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </div>
        <label className="custom-test-checkbox">
          <input name="public" type="checkbox" defaultChecked={test?.isPublic ?? false} />
          Опубликовать для других игроков
        </label>
        <fieldset className="account-form custom-test-regions">
          <legend>Регионы и порядок прохождения</legend>
          {status === 'loading' && <p role="status">Загружаем регионы…</p>}
          {status === 'error' && (
            <div>
              <p role="alert">Не удалось загрузить список регионов.</p>
              <button className="button button-secondary" type="button" onClick={retry}>Повторить загрузку</button>
            </div>
          )}
          {status === 'ready' && (
            <div className="custom-test-field">
              <label htmlFor="custom-test-region">Название региона</label>
              <input
                id="custom-test-region"
                type="search"
                value={search}
                placeholder="Например, Карелия"
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault() }}
              />
              {matches.length > 0 ? (
                <ul className="custom-test-region-results" aria-label="Регионы для добавления">
                  {matches.map(({ id, name }) => (
                    <li key={id}>
                      <button
                        className="button button-secondary"
                        type="button"
                        aria-label={`Добавить — ${name}`}
                        onClick={() => setPicked((previous) => previous.includes(id) ? previous : [...previous, id])}
                      >
                        <span>{name}</span><span aria-hidden="true">+</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p role="status">{remaining.length ? 'По этому запросу регионы не найдены.' : 'Доступных регионов для добавления нет.'}</p>
              )}
            </div>
          )}
          {picked.length > 0 && (
            <ol className="custom-test-order">
              {picked.map((id, index) => {
                const name = names.get(id) ?? initialNames.get(id) ?? id
                return (
                  <li key={id}>
                    <span>{name}{status === 'ready' && !availableIds.has(id) && ' · Режим недоступен'}</span>
                    <div className="custom-test-actions">
                      <button type="button" className="button button-secondary" disabled={index === 0}
                        aria-label={`Выше — ${name}`} onClick={() => moveRegion(index, -1)}>↑</button>
                      <button type="button" className="button button-secondary" disabled={index === picked.length - 1}
                        aria-label={`Ниже — ${name}`} onClick={() => moveRegion(index, 1)}>↓</button>
                      <button type="button" className="button button-secondary" aria-label={`Убрать — ${name}`}
                        onClick={() => setPicked((previous) => previous.filter((item) => item !== id))}>Убрать</button>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </fieldset>
        {saveError && <p className="account-error" role="alert">{saveError}</p>}
        <button
          className="button button-primary"
          type="submit"
          disabled={!picked.length || status !== 'ready' || picked.some((id) => !availableIds.has(id))}
        >
          {saving ? 'Сохраняем…' : 'Сохранить тест'}
        </button>
      </fieldset>
    </form>
  )
}
