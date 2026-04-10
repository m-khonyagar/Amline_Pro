import { useMemo } from 'react'
import type { AuthUser } from '@/lib/auth'

const storyUser: AuthUser = {
  id: 'story-user',
  mobile: '09120000000',
  national_code: null,
  full_name: 'Storybook User',
  role: 'user',
  trust_score: 70,
  is_active: true,
  created_at: '2025-01-01T00:00:00Z',
}

export function useAuth() {
  return useMemo(
    () => ({
      user: storyUser,
      isAuthenticated: true,
      isLoading: false,
      sendOTP: async () => {},
      verifyOTP: async () => {},
      logout: () => {},
      reloadUser: async () => {},
    }),
    []
  )
}
