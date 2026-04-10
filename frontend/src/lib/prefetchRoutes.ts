// filename: src/lib/prefetchRoutes.ts
import { useEffect } from 'react'

const prefetched = new Set<string>()

function mark(key: string) {
  if (prefetched.has(key)) return false
  prefetched.add(key)
  return true
}

export function prefetchContractsPage() {
  if (!mark('contracts')) return
  void import('@/pages/ContractsPage')
}

export function prefetchMarketPage() {
  if (!mark('market')) return
  void import('@/pages/MarketPage')
}

export function prefetchLoginPage() {
  if (!mark('login')) return
  void import('@/pages/LoginPage')
}

export function prefetchAccountPage() {
  if (!mark('account')) return
  void import('@/pages/AccountPage')
}

/** پیش‌بارگذاری chunk صفحات مهم وقتی مرورگر بیکار است */
export function usePrefetchImportantRoutes() {
  useEffect(() => {
    const run = () => {
      prefetchContractsPage()
      prefetchMarketPage()
    }
    const id =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback(run)
        : window.setTimeout(run, 2000)
    return () => {
      if (typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(id as number)
      } else {
        window.clearTimeout(id as number)
      }
    }
  }, [])
}
