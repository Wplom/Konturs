import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { saveTrainingResult } from '../utils/trainingResultsApi.js'

export default function TrainingResultSave({ submissionId, mode, regionId = '', total, firstTryCount }) {
  const [status, setStatus] = useState('saving')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true

    saveTrainingResult({ submissionId, mode, regionId, total, firstTryCount })
      .then((saved) => {
        if (active) setStatus(saved ? 'saved' : 'guest')
      })
      .catch(() => {
        if (active) setStatus('error')
      })

    return () => { active = false }
  }, [submissionId, mode, regionId, total, firstTryCount, attempt])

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
    return <p role="status"><Link to="/account">Войди</Link> перед тренировкой, чтобы раунды попадали в историю.</p>
  }

  if (status === 'saved') {
    return <p role="status">Раунд сохранён. <Link to="/account">История тренировок</Link></p>
  }

  return <p role="status">Сохраняем результат…</p>
}
