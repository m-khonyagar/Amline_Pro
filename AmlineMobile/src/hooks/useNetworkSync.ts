import { useEffect, useRef } from 'react'
import NetInfo from '@react-native-community/netinfo'
import { useAuth } from './useAuth'
import { flushSyncQueue } from '../services/syncFlush'

/**
 * هنگام اتصال مجدد به شبکه، صف همگام‌سازی را تلاش می‌کند (نیاز به ورود و توکن معتبر).
 */
export function useNetworkSync() {
  const { isAuthenticated } = useAuth()
  const flushing = useRef(false)

  useEffect(() => {
    if (!isAuthenticated) return

    const run = async () => {
      if (flushing.current) return
      flushing.current = true
      try {
        await flushSyncQueue()
      } finally {
        flushing.current = false
      }
    }

    const unsub = NetInfo.addEventListener((state) => {
      if (state.isConnected) void run()
    })

    void NetInfo.fetch().then((state) => {
      if (state.isConnected) void run()
    })

    return () => {
      unsub()
    }
  }, [isAuthenticated])
}
