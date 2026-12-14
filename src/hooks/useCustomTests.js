import { useEffect, useState } from 'react'
import { loadCustomTests } from '../utils/customTestsApi.js'

export function useCustomTests(testId) {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    loadCustomTests(testId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({ testId, attempt, data, status: data ? 'ready' : 'not-found' })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ testId, attempt, status: 'error' })
      })
    return () => controller.abort()
  }, [testId, attempt])

  function retry() {
    setAttempt((previous) => previous + 1)
  }

  const current = result?.testId === testId && result?.attempt === attempt
  return { data: current ? result.data : null, status: current ? result.status : 'loading', retry }
}
