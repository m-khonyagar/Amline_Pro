import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { API_ROOT } from '../config'

export const TOKEN_KEY = 'amline_token'
export const REFRESH_KEY = 'amline_refresh_token'

export async function setTokens(access: string, refresh: string) {
  await AsyncStorage.setItem(TOKEN_KEY, access)
  await AsyncStorage.setItem(REFRESH_KEY, refresh)
}

export async function clearTokens() {
  await AsyncStorage.removeItem(TOKEN_KEY)
  await AsyncStorage.removeItem(REFRESH_KEY)
}

const api = axios.create({
  baseURL: API_ROOT,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await AsyncStorage.getItem(TOKEN_KEY)
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean }
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true
      const refreshToken = await AsyncStorage.getItem(REFRESH_KEY)
      if (refreshToken) {
        try {
          const { data } = await axios.post<{ access_token: string; refresh_token: string }>(
            `${API_ROOT}/auth/refresh`,
            null,
            { params: { refresh_token: refreshToken } }
          )
          await setTokens(data.access_token, data.refresh_token)
          if (original.headers) {
            original.headers.Authorization = `Bearer ${data.access_token}`
          }
          return api(original)
        } catch {
          await clearTokens()
        }
      }
    }
    return Promise.reject(error)
  }
)

export default api
