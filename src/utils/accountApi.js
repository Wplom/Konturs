const validationMessages = {
  password_mismatch: 'Пароли не совпадают.',
  password_too_short: 'Пароль слишком короткий.',
  password_too_common: 'Выбери менее распространённый пароль.',
  password_entirely_numeric: 'Пароль должен содержать не только цифры.',
  password_too_similar: 'Пароль слишком похож на имя пользователя.',
  unique: 'Это имя пользователя уже занято.',
  invalid: 'Проверь формат введённых данных.',
}

async function requestSession(action, options) {
  const response = await fetch(`/api/auth/${action}/`, options)
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const validationErrors = Object.values(data?.fields ?? {}).flatMap((errors) =>
      errors.map(({ code, message }) => validationMessages[code] ?? message),
    )

    if (response.status === 403) {
      throw new Error('Сессия устарела. Обнови страницу и попробуй снова.')
    }

    throw new Error(
      validationErrors.join(' ') || data?.error || 'Не удалось выполнить запрос к серверу аккаунтов.',
    )
  }

  if (typeof data?.csrfToken !== 'string' || (data.user !== null && typeof data.user?.username !== 'string')) {
    throw new Error('Сервер вернул неожиданный ответ.')
  }

  return data
}

export function getAccountSession(signal) {
  return requestSession('session', { signal })
}

export function updateAccountSession(action, data, csrfToken) {
  return requestSession(action, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRFToken': csrfToken,
    },
    body: JSON.stringify(data),
  })
}
