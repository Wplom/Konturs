import { useEffect, useState } from 'react'

export function useLocalMap(regionId) {
  const [result, setResult] = useState({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadLocalMap() {
      try {
        const response = await fetch(`/api/regions/${encodeURIComponent(regionId)}/local-map/`, {
          signal: controller.signal,
        })

        if (response.status === 404) {
          if (!controller.signal.aborted) setResult({ status: 'not-found' })
          return
        }
        if (!response.ok) throw new Error(`HTTP ${response.status}`)

        const data = await response.json()
        if (
          data?.region?.id !== regionId ||
          !data.region.name ||
          !Array.isArray(data.region.bounds) ||
          !Array.isArray(data.region.populationSources) ||
          !['Polygon', 'MultiPolygon'].includes(data.boundary?.type) ||
          !Array.isArray(data.districts) ||
          !Array.isArray(data.settlements)
        ) {
          throw new Error('Неожиданный формат карты региона')
        }
        if (!controller.signal.aborted) setResult({ status: 'ready', data })
      } catch {
        if (!controller.signal.aborted) setResult({ status: 'error' })
      }
    }

    loadLocalMap()
    return () => controller.abort()
  }, [attempt, regionId])

  function retry() {
    setResult({ status: 'loading' })
    setAttempt((previous) => previous + 1)
  }

  return { ...result, retry }
}
