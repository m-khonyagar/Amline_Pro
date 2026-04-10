import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { sendOTP, verifyOTP, fetchMe, type UserMe } from '../services/auth'
import { clearTokens, setTokens, TOKEN_KEY } from '../services/api'

type AuthContextType = {
  user: UserMe | null
  isAuthenticated: boolean
  isLoading: boolean
  sendOTP: (mobile: string) => Promise<void>
  verifyOTP: (mobile: string, code: string) => Promise<void>
  logout: () => Promise<void>
  reloadUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserMe | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const loadUser = useCallback(async () => {
    const token = await AsyncStorage.getItem(TOKEN_KEY)
    if (!token) {
      setUser(null)
      return
    }
    try {
      const me = await fetchMe()
      setUser(me)
    } catch {
      setUser(null)
      await clearTokens()
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setIsLoading(true)
      await loadUser()
      if (!cancelled) setIsLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [loadUser])

  const handleSendOTP = useCallback(async (mobile: string) => {
    await sendOTP(mobile)
  }, [])

  const handleVerifyOTP = useCallback(async (mobile: string, code: string) => {
    const res = await verifyOTP(mobile, code)
    await setTokens(res.access_token, res.refresh_token)
    const me = await fetchMe()
    setUser(me)
  }, [])

  const logout = useCallback(async () => {
    await clearTokens()
    setUser(null)
  }, [])

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      isAuthenticated: !!user,
      isLoading,
      sendOTP: handleSendOTP,
      verifyOTP: handleVerifyOTP,
      logout,
      reloadUser: loadUser,
    }),
    [user, isLoading, handleSendOTP, handleVerifyOTP, logout, loadUser]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
