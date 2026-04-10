// filename: src/lib/api.ts
import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'

const TOKEN_KEY = 'amline_token'
const REFRESH_KEY = 'amline_refresh_token'

export function getAccessToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY)
}

export function setTokens(access: string, refresh: string) {
  localStorage.setItem(TOKEN_KEY, access)
  localStorage.setItem(REFRESH_KEY, refresh)
}

export function clearTokens() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_KEY)
}

function migrateLegacyTokenIfNeeded() {
  const raw = localStorage.getItem(TOKEN_KEY)
  if (!raw || !raw.startsWith('{')) return
  try {
    const parsed = JSON.parse(raw) as { access_token?: string; refresh_token?: string }
    if (parsed?.access_token && parsed?.refresh_token) {
      setTokens(parsed.access_token, parsed.refresh_token)
    }
  } catch {
    /* ignore */
  }
}

migrateLegacyTokenIfNeeded()

const api = axios.create({
  baseURL: '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken()
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean }
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true
      const refreshToken = getRefreshToken()
      if (refreshToken) {
        try {
          const { data } = await axios.post<{ access_token: string; refresh_token: string }>(
            '/api/v1/auth/refresh',
            null,
            { params: { refresh_token: refreshToken } }
          )
          setTokens(data.access_token, data.refresh_token)
          if (original.headers) {
            original.headers.Authorization = `Bearer ${data.access_token}`
          }
          return api(original)
        } catch {
          clearTokens()
          if (!window.location.pathname.startsWith('/login')) {
            window.location.href = '/login'
          }
        }
      }
    }
    return Promise.reject(error)
  }
)

export default api
