import {useEffect,useState} from 'react'
const regionsUrl = import.meta.env.BASE_URL + 'data/regions.json'
export function useRegions(){
  const [regions, setRegions] = useState([])
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    const controller = new AbortController()

    async function loadRegions() {
      try {
        const response = await fetch(regionsUrl, {
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const data = await response.json()

        if (!Array.isArray(data)) {
          throw new Error('Ожидался список регионов')
        }

        if (!controller.signal.aborted) {
          setRegions(data)
          setStatus('ready')
        }
      } catch {
        if (!controller.signal.aborted) {
          setStatus('error')
        }
      }
    }

    loadRegions()

    return () => controller.abort()
  }, [])

  return { regions, status }
}