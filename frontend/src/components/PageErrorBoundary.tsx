import { useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { ErrorBoundary } from '@/components/ErrorBoundary'

export function PageErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>
}
