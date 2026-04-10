// filename: src/components/layout/AdminLayout.tsx
import { Link, Outlet } from 'react-router-dom'
import { PageErrorBoundary } from '@/components/PageErrorBoundary'
import { AdminSidebar } from './AdminSidebar'

export function AdminLayout() {
  return (
    <div className="min-h-screen bg-surface dark:bg-surface-dark">
      <div className="border-b border-gray-200 bg-white/90 px-4 py-3 text-right dark:border-gray-800 dark:bg-gray-950/90">
        <Link to="/" className="text-sm font-medium text-primary underline dark:text-accent">
          ← بازگشت به سایت املاین
        </Link>
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 md:flex-row">
        <aside className="w-full shrink-0 md:w-56">
          <div className="rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-950">
            <p className="mb-2 px-2 text-xs font-medium text-gray-500">پنل مدیریت</p>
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
