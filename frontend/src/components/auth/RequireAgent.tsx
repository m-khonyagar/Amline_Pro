// filename: src/components/auth/RequireAgent.tsx
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { useAuth } from '@/hooks/useAuth'

export function RequireAgent() {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <PageSkeleton />
      </div>
    )
  }

  if (!user) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`)
    return <Navigate to={`/login?next=${next}`} replace />
  }

  if (user.role !== 'agent' && user.role !== 'admin') {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}
