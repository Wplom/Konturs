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

export async function loadTrainingHistory(kind, page, signal) {
  const query = new URLSearchParams({ kind, page: String(page) })
  const response = await fetch(`${resultsUrl}?${query}`, { signal })
  const data = await readResponse(response)
  if (!Array.isArray(data.results) || !Number.isInteger(data.page) || !Number.isInteger(data.pageCount)) {
    throw new Error('Сервер вернул неожиданный формат истории.')
  }

  return data
}
