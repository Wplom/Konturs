import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { saveTrainingResult } from '../utils/trainingResultsApi.js'

export default function TrainingResultSave({ submissionId, mode, regionId = '', total, firstTryCount }) {
  const result = useMemo(
    () => ({ submissionId, mode, regionId, total, firstTryCount }),
    [submissionId, mode, regionId, total, firstTryCount],
  )

  return (
    <ResultSave
      result={result}
      save={saveTrainingResult}
      savedMessage="Раунд сохранён."
      guestMessage="перед тренировкой, чтобы раунды попадали в историю."
    />
  )
}

export function ResultSave({ result, save, savedMessage, guestMessage }) {
  const [status, setStatus] = useState('saving')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true

    save(result)
      .then((saved) => {
        if (active) setStatus(saved ? 'saved' : 'guest')
      })
      .catch(() => {
        if (active) setStatus('error')
      })

    return () => { active = false }
  }, [result, save, attempt])

  function retry() {
    setStatus('saving')
    setAttempt((previous) => previous + 1)
  }

  if (status === 'error') {
    return (
      <div>
        <p role="alert">Не удалось сохранить результат.</p>
        <button className="button button-secondary" type="button" onClick={retry}>Повторить сохранение</button>
      </div>
    )
  }

  if (status === 'guest') {
    return <p role="status"><Link to="/account">Войди</Link> {guestMessage}</p>
  }

  if (status === 'saved') {
    return <p role="status">{savedMessage} <Link to="/account">История тренировок</Link></p>
  }

  return <p role="status">Сохраняем результат…</p>
}
