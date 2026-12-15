import { useEffect, useState } from 'react'
import TrainingHistory from '../components/TrainingHistory.jsx'
import { getAccountSession, updateAccountSession } from '../utils/accountApi.js'
import './AccountPage.css'

export default function AccountPage() {
  const [session, setSession] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [mode, setMode] = useState('login')
  const [submitting, setSubmitting] = useState(false)
  const [actionError, setActionError] = useState('')

  const registering = mode === 'register'
  const submitLabel = registering ? 'Создать аккаунт' : 'Войти'

  useEffect(() => {
    const controller = new AbortController()

    getAccountSession(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setSession(data)
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true)
      })

    return () => controller.abort()
  }, [attempt])

  function retry() {
    setLoadError(false)
    setAttempt((previous) => previous + 1)
  }

  function changeMode(nextMode) {
    setMode(nextMode)
    setActionError('')
  }

  async function send(action, data) {
    setSubmitting(true)
    setActionError('')

    try {
      setSession(await updateAccountSession(action, data, session.csrfToken))

      if (action === 'logout') setMode('login')
    } catch (error) {
      setActionError(error instanceof TypeError ? 'Не удалось связаться с сервером.' : error.message)
    } finally {
      setSubmitting(false)
    }
  }

  function submitCredentials(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    send(mode, fields)
  }

  return (
    <section className="account-page">
      <h1>Аккаунт</h1>

      {loadError && (
        <div className="content-card notice account-card">
          <p role="alert">Не удалось загрузить аккаунт. Проверь, запущен ли Django.</p>
          <button className="button button-secondary" type="button" onClick={retry}>
            Повторить загрузку
          </button>
        </div>
      )}

      {!session && !loadError && <p role="status">Проверяем сессию…</p>}

      {session?.user && (
        <>
          <div className="account-profile">
            <div className="account-profile-identity">
              <span className="account-profile-avatar" aria-hidden="true">
                {Array.from(session.user.username)[0]?.toUpperCase()}
              </span>
              <div className="account-profile-details">
                <p>Имя пользователя</p>
                <h2>{session.user.username}</h2>
              </div>
            </div>
            <button
              className="button button-secondary"
              type="button"
              disabled={submitting}
              onClick={() => send('logout', {})}
            >
              {submitting ? 'Выходим…' : 'Выйти'}
            </button>
            {actionError && <p className="account-error" role="alert">{actionError}</p>}
          </div>
          <TrainingHistory key={session.user.id} />
        </>
      )}

      {session && !session.user && (
        <div className="content-card account-card">
          <div className="account-options" role="group" aria-label="Действие с аккаунтом">
            <button
              className={registering ? 'button button-secondary' : 'button button-primary'}
              type="button"
              aria-pressed={!registering}
              disabled={submitting}
              onClick={() => changeMode('login')}
            >
              Вход
            </button>
            <button
              className={registering ? 'button button-primary' : 'button button-secondary'}
              type="button"
              aria-pressed={registering}
              disabled={submitting}
              onClick={() => changeMode('register')}
            >
              Регистрация
            </button>
          </div>

          <form key={mode} onSubmit={submitCredentials}>
            <fieldset className="account-form" disabled={submitting}>
              <label>
                Имя пользователя
                <input name="username" autoComplete="username" autoCapitalize="none" maxLength={150} required />
              </label>
              <label>
                Пароль
                <input
                  name={registering ? 'password1' : 'password'}
                  type="password"
                  autoComplete={registering ? 'new-password' : 'current-password'}
                  required
                />
              </label>
              {registering && (
                <label>
                  Повтори пароль
                  <input name="password2" type="password" autoComplete="new-password" required />
                </label>
              )}
              {actionError && <p className="account-error" role="alert">{actionError}</p>}
              <button className="button button-primary" type="submit">
                {submitting ? 'Отправляем…' : submitLabel}
              </button>
            </fieldset>
          </form>
        </div>
      )}
    </section>
  )
}
