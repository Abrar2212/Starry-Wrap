import { apiUrl } from '../../config'

export async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const fullUrl = apiUrl(url)
  const token = localStorage.getItem('starry_wrap_access_token') || ''
  const headersObj: Record<string, string> = {}

  if (options.headers) {
    if (options.headers instanceof Headers) {
      options.headers.forEach((val, key) => {
        headersObj[key] = val
      })
    } else if (Array.isArray(options.headers)) {
      options.headers.forEach(([key, val]) => {
        headersObj[key] = val
      })
    } else {
      Object.assign(headersObj, options.headers)
    }
  }

  if (token) {
    headersObj['Authorization'] = `Bearer ${token}`
  }

  const method = (options.method || 'GET').toUpperCase()
  const fetchInit: RequestInit = {
    ...options,
    headers: headersObj,
    credentials: 'include',
    ...(method === 'GET' ? { cache: 'no-store' } : {}),
  }

  try {
    const response = await fetch(fullUrl, fetchInit)

    // Silent refresh on 401 Unauthorized
    if (response.status === 401 && !url.includes('/api/auth/')) {
      try {
        const refreshRes = await fetch(apiUrl('/api/auth/refresh'), {
          method: 'POST',
          credentials: 'include',
        })
        if (refreshRes.ok) {
          const data = await refreshRes.json()
          if (data.accessToken) {
            localStorage.setItem('starry_wrap_access_token', data.accessToken)
            localStorage.setItem('starry_wrap_user', JSON.stringify(data.user))
            headersObj['Authorization'] = `Bearer ${data.accessToken}`
            return fetch(fullUrl, { ...fetchInit, headers: headersObj })
          }
        }
      } catch {
        // Ignore refresh error
      }
    }

    return response
  } catch (err: unknown) {
    console.error(`authFetch network error on ${url}:`, err)
    throw err
  }
}
