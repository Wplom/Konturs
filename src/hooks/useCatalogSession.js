import { useEffect, useState } from 'react'
import { getAccountSession } from '../utils/accountApi.js'

export function useCatalogSession() {
  const [session, setSession] = useState(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    getAccountSession(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setSession(data)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })

    return () => controller.abort()
  }, [])

  return { session, error }
}
