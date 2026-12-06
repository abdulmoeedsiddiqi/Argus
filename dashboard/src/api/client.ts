const BASE_URL = '/admin'
const DEMO_USERNAME = 'admin'
const DEMO_PASSWORD = 'demo-admin-password-not-for-real-use'

let authToken: string | null = localStorage.getItem('argus_token')
let refreshing: Promise<void> | null = null

export function setToken(token: string | null) {
  authToken = token
  if (token) {
    localStorage.setItem('argus_token', token)
  } else {
    localStorage.removeItem('argus_token')
  }
}

export function getToken(): string | null {
  return authToken
}

async function refreshToken(): Promise<void> {
  if (refreshing) return refreshing
  refreshing = (async () => {
    try {
      const res = await fetch(`${BASE_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: DEMO_USERNAME, password: DEMO_PASSWORD }),
      })
      if (res.ok) {
        const data = await res.json()
        setToken(data.token)
      }
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  }
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`
  }

  let res = await fetch(`${BASE_URL}${path}`, { ...options, headers })

  if (res.status === 401 && path !== '/login') {
    await refreshToken()
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`
      res = await fetch(`${BASE_URL}${path}`, { ...options, headers })
    }
  }

  if (!res.ok) {
    const body = await res.text()
    throw new Error(body || `HTTP ${res.status}`)
  }

  if (res.status === 204) return undefined as T

  const text = await res.text()
  return text ? JSON.parse(text) : undefined as T
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
}
