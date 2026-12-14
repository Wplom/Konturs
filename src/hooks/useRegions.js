import { useEffect, useState } from 'react'

export function useRegions({ regionId, includeAssociations = false } = {}) {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  const path = regionId ? `/api/regions/${encodeURIComponent(regionId)}/` : '/api/regions/'
  const url = includeAssociations && !regionId ? `${path}?include=associations` : path

  useEffect(() => {
    const controller = new AbortController()

    async function loadRegions() {
      try {
        const response = await fetch(url, { signal: controller.signal })
        const missingRegion = regionId && response.status === 404
        if (!response.ok && !missingRegion) throw new Error(`HTTP ${response.status}`)

        const data = missingRegion ? [] : await response.json()
        const regions = regionId && !missingRegion ? [data] : data
        if (!Array.isArray(regions) || regions.some((region) => typeof region?.id !== 'string')) {
          throw new Error('Сервер вернул неожиданный формат каталога.')
        }

        if (!controller.signal.aborted) {
          setResult({ url, attempt, status: 'ready', regions })
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({ url, attempt, status: 'error', regions: [] })
        }
      }
    }

    loadRegions()
    return () => controller.abort()
  }, [url, attempt, regionId])

  function retry() {
    setAttempt((previous) => previous + 1)
  }

  const current = result?.url === url && result.attempt === attempt
  return {
    regions: current ? result.regions : [],
    status: current ? result.status : 'loading',
    retry,
  }
}
