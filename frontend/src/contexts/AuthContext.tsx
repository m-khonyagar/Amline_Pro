// filename: src/contexts/AuthContext.tsx
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { fetchMe, sendOTP, verifyOTP, type UserMe } from '@/lib/auth'
import { clearTokens, setTokens } from '@/lib/api'
import { trackLogin } from '@/lib/analytics'

export type AuthUser = UserMe

type AuthContextType = {
  user: AuthUser | null
  isAuthenticated: boolean
  isLoading: boolean
  sendOTP: (mobile: string) => Promise<void>
  verifyOTP: (mobile: string, code: string) => Promise<void>
  logout: () => void
  reloadUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const loadUser = useCallback(async () => {
    if (!localStorage.getItem('amline_token')) {
      setUser(null)
      return
    }
    try {
      const me = await fetchMe()
      setUser(me)
    } catch {
      setUser(null)
      clearTokens()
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
    setTokens(res.access_token, res.refresh_token)
    const me = await fetchMe()
    setUser(me)
    trackLogin('otp')
  }, [])

  const logout = useCallback(() => {
    clearTokens()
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
