import { getAccountSession } from './accountApi.js'

const resultsUrl = '/api/training/results/'

async function readResponse(response) {
  const data = await response.json().catch(() => null)

  if (!response.ok || !data) {
    throw new Error(data?.error || 'Сервер не смог обработать запрос о результатах.')
  }

  return data
}

async function saveResult(url, result) {
  const session = await getAccountSession()
  if (!session.user) return false

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRFToken': session.csrfToken,
    },
    body: JSON.stringify(result),
  })

  await readResponse(response)
  return true
}

export function saveTrainingResult(result) {
  return saveResult(resultsUrl, result)
}

export function saveCustomTestResult({ testId, ...result }) {
  return saveResult(`/api/custom-tests/${testId}/results/`, result)
}

export async function loadTrainingHistory(signal) {
  const response = await fetch(resultsUrl, { signal })
  const data = await readResponse(response)
  if (!Array.isArray(data.results)) {
    throw new Error('Сервер вернул неожиданный формат истории.')
  }

  return { rounds: data.results, customTests: data.customTests ?? [] }
}
