// filename: src/components/layout/AdminLayout.tsx
import { Link, Outlet } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { PageErrorBoundary } from '@/components/PageErrorBoundary'
import { useAuth } from '@/hooks/useAuth'
import { AdminSidebar } from './AdminSidebar'

export function AdminLayout() {
  const { user, logout } = useAuth()

  return (
    <div className="min-h-screen bg-surface dark:bg-surface-dark">
      <header className="border-b border-gray-200 bg-white/95 px-4 py-3 dark:border-gray-800 dark:bg-gray-950/95">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-right">
            <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary dark:bg-accent/20 dark:text-accent">
              ادمین
            </span>
            <Link to="/" className="text-sm font-medium text-primary underline dark:text-accent">
              ← سایت املاین
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {user ? (
              <span className="text-xs text-gray-600 dark:text-gray-400" dir="ltr">
                {user.mobile}
              </span>
            ) : null}
            <Button type="button" variant="outline" size="sm" onClick={() => logout()}>
              خروج
            </Button>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 lg:flex-row">
        <aside className="w-full shrink-0 lg:w-64">
          <div className="rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-950">
            <p className="mb-2 px-2 text-xs font-medium text-gray-500">پنل مدیریت یکپارچه</p>
            <AdminSidebar />
          </div>
        </aside>
        <main className="min-w-0 flex-1">
          <PageErrorBoundary>
            <Outlet />
          </PageErrorBoundary>
        </main>
      </div>
    </div>
  )
}
