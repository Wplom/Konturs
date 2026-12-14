import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCatalogSession } from '../hooks/useCatalogSession.js'
import { useRegions } from '../hooks/useRegions.js'
import './AccountPage.css'
import './RegionEditorPage.css'

const actions = {
  create: { title: 'Добавить регион', permission: 'addRegion', submit: 'Сохранить регион', progress: 'Сохраняем регион…' },
  edit: { title: 'Изменить регион', permission: 'changeRegion', submit: 'Сохранить изменения', progress: 'Сохраняем изменения…' },
  delete: { title: 'Удалить регион', permission: 'deleteRegion', submit: 'Удалить регион', progress: 'Удаляем регион…' },
  importMap: {
    title: 'Импорт локальной карты',
    permission: 'importLocalMap',
    submit: 'Импортировать карту',
    progress: 'Импортируем карту. Это может занять несколько минут.',
  },
}

export default function RegionEditorPage({ action = 'create' }) {
  const { regionId } = useParams()
  const { session, error } = useCatalogSession()
  const { title, permission } = actions[action]
  const loadRegion = Boolean(regionId)

  return (
    <section className="account-page region-editor">
      <Link to={regionId ? `/regions/${regionId}` : '/regions'}>
        {regionId ? 'В карточку региона' : 'В каталог'}
      </Link>
      <h1>{title}</h1>
      {error && <p role="alert">Не удалось проверить доступ. Обнови страницу.</p>}
      {!session && !error && <p role="status">Проверяем доступ…</p>}
      {session && !session.user && <p>Войди через страницу <Link to="/account">«Аккаунт»</Link>.</p>}
      {session?.user && !session.permissions?.[permission] && (
        <p role="alert">У тебя нет прав для этого действия.</p>
      )}
      {session?.permissions?.[permission] && (
        loadRegion
          ? <ExistingRegionForm key={`${action}-${regionId}`} session={session} regionId={regionId} action={action} />
          : <EditorForm key={`${action}-${regionId}`} session={session} regionId={regionId} action={action} />
      )}
    </section>
  )
}

function ExistingRegionForm({ session, regionId, action }) {
  const { regions, status, retry } = useRegions({ regionId })
  if (status === 'loading') return <p role="status">Загружаем карточку…</p>
  if (status === 'error') {
    return (
      <div className="notice">
        <p role="alert">Не удалось загрузить карточку.</p>
        <button className="button button-secondary" type="button" onClick={retry}>Повторить загрузку</button>
      </div>
    )
  }
  const region = regions[0]
  if (!region) return <p role="status">Регион не найден.</p>

  return <EditorForm session={session} regionId={regionId} region={region} action={action} />
}

function EditorForm({ session, regionId, region, action }) {
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const importing = action === 'importMap'
  const updatingMap = importing && region.hasLocalMap
  const deleting = action === 'delete'

  async function submit(event) {
    event.preventDefault()
    const body = deleting ? undefined : new FormData(event.currentTarget)
    const endpoint = regionId ? `/api/regions/${encodeURIComponent(regionId)}/` : '/api/regions/'
    const url = importing ? `${endpoint}local-map/` : endpoint
    setSaving(true)
    setError('')

    try {
      const response = await fetch(url, {
        method: deleting ? 'DELETE' : 'POST',
        headers: { 'X-CSRFToken': session.csrfToken },
        body,
      })
      if (deleting && response.status === 204) {
        navigate('/regions', { replace: true })
        return
      }

      const data = await response.json().catch(() => null)
      if (!response.ok) {
        const messages = Object.values(data?.fields ?? {}).flatMap((errors) =>
          errors.map(({ message }) => message),
        )
        throw new Error(messages.join(' ') || data?.error || 'Не удалось сохранить данные.')
      }

      const regionPath = `/regions/${data.id}`
      const offerMap = action === 'create' && session.permissions.importLocalMap
      navigate(offerMap ? `${regionPath}/map/import` : regionPath, {
        replace: true,
        state: importing ? { mapSaved: true } : undefined,
      })
    } catch (problem) {
      setError(problem instanceof TypeError ? 'Не удалось связаться с сервером.' : problem.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="content-card account-card" onSubmit={submit}>
      <fieldset className="account-form" disabled={saving}>
        {importing && (
          <>
            <div>
              <p><strong>{region.name}</strong></p>
              {updatingMap && <p>Новые контуры и города появятся после успешного импорта.</p>}
            </div>
            <MapFields />
          </>
        )}
        {deleting && (
          <div>
            <p><strong>{region.name}</strong></p>
            <p>Карточка, ассоциации и локальная карта будут удалены. Сохранённые результаты тренировок останутся в истории.</p>
          </div>
        )}
        {!importing && !deleting && <RegionFields region={region} />}
        {error && <p className="account-error" role="alert">{error}</p>}
        <div className="region-editor-actions">
          <button className={`button ${deleting ? 'region-editor-delete' : 'button-primary'}`} type="submit">
            {updatingMap ? 'Обновить карту' : actions[action].submit}
          </button>
          {regionId && (
            <Link to={`/regions/${regionId}`}>{importing && !updatingMap ? 'Сделать позже' : 'Отмена'}</Link>
          )}
        </div>
        {saving && <p role="status">{actions[action].progress}</p>}
      </fieldset>
    </form>
  )
}

function RegionFields({ region }) {
  return (
    <>
      <label>
        Код региона
        <input name="id" defaultValue={region?.id} readOnly={Boolean(region)} placeholder="Например, ru-ce" autoCapitalize="none" maxLength={50} required />
        {!region && <small>Строчные латинские буквы, цифры и дефисы.</small>}
      </label>
      <label>
        Название региона
        <input name="name" defaultValue={region?.name} maxLength={150} required />
      </label>
      <label>
        Административный центр
        <input name="capital" defaultValue={region?.capital} maxLength={150} required />
      </label>
      <label>
        Путь к флагу
        <input name="flag" defaultValue={region?.flag} placeholder="flags/ru-ce.webp" maxLength={255} />
        <small>Укажи путь к файлу из public/flags или оставь поле пустым.</small>
      </label>
      <label>
        Ссылка на источник флага
        <input name="flag_source" defaultValue={region?.flagSource} type="url" maxLength={500} />
      </label>
      <fieldset className="account-form region-editor-associations">
        <legend>Ассоциации</legend>
        <div className="region-editor-association">
          <label htmlFor="region-association-contour">По контуру</label>
          <textarea id="region-association-contour" name="association_contour" defaultValue={region?.associations?.name} rows={3} />
        </div>
        <div className="region-editor-association">
          <label htmlFor="region-association-flag">По флагу</label>
          <textarea id="region-association-flag" name="association_flag" defaultValue={region?.associations?.flag} rows={3} />
        </div>
        <div className="region-editor-association">
          <label htmlFor="region-association-capital">По административному центру</label>
          <textarea id="region-association-capital" name="association_capital" defaultValue={region?.associations?.capital} rows={3} />
        </div>
      </fieldset>
    </>
  )
}

function MapFields() {
  return (
    <>
      <label>
        Номер отношения в OpenStreetMap
        <input name="osm_id" inputMode="numeric" placeholder="Например, 109877" maxLength={20} required />
      </label>
      <label>
        Имя страницы CityPopulation
        <input name="citypopulation" placeholder="Например, cecenija" autoCapitalize="none" maxLength={80} />
        <small>Оставь поле пустым для карты только с районами.</small>
      </label>
      <label>
        Минимальная численность населения
        <input name="min_population" type="number" min={1} max={2147483647} />
        <small>Если поле пустое, будут выбраны до 10 крупнейших населённых пунктов.</small>
      </label>
      <label className="region-editor-checkbox">
        <input type="checkbox" name="include_urban_settlements" />
        Включить посёлки городского типа
      </label>
      <label className="region-editor-checkbox">
        <input type="checkbox" name="include_uncovered_area" />
        Добавить проверенную территорию вне районов в общий контур
      </label>
    </>
  )
}
