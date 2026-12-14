function testUrl(testId) {
  return testId ? `/api/custom-tests/${encodeURIComponent(testId)}/` : '/api/custom-tests/'
}

export async function loadCustomTests(testId, signal) {
  const response = await fetch(testUrl(testId), { signal })
  if (response.status === 404) return null
  if (!response.ok) throw new Error('Не удалось загрузить тесты.')
  return response.json()
}

export async function saveCustomTest(testId, fields, csrfToken) {
  const response = await fetch(testUrl(testId), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrfToken },
    body: JSON.stringify(fields),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !Number.isInteger(data?.id)) {
    throw new Error(data?.error || 'Не удалось сохранить тест.')
  }
  return data.id
}

export const customTestModeLabels = {
  cities: 'По городам',
  districts: 'По районам',
}
