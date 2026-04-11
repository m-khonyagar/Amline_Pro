// filename: src/components/layout/AdvisorLayout.tsx
import { Link, NavLink, Outlet } from 'react-router-dom'
import { PageErrorBoundary } from '@/components/PageErrorBoundary'
import { cn } from '@/lib/utils'

const nav = [
  { to: 'dashboard', label: 'نمای کلی' },
  { to: 'leads', label: 'سرنخ‌ها' },
  { to: 'listings', label: 'آگهی‌های من' },
  { to: 'team', label: 'مدیریت تیم' },
  { to: 'collaborations', label: 'همکاری با مشاوران' },
  { to: 'calendar', label: 'تقویم بازدید' },
  { to: 'commissions', label: 'کمیسیون' },
  { to: 'withdraw', label: 'درخواست تسویه' },
  { to: 'messages', label: 'پیام‌ها' },
  { to: 'academy', label: 'آکادمی' },
  { to: 'profile', label: 'پروفایل' },
]

export function AdvisorLayout() {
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
            <p className="mb-2 px-2 text-xs font-medium text-gray-500">پنل مشاور</p>
            <nav className="flex flex-col gap-1">
              {nav.map((n) => (
                <NavLink
                  key={n.to}
                  to={`/advisor/${n.to}`}
                  className={({ isActive }) =>
                    cn(
                      'rounded-xl px-3 py-2 text-sm font-medium',
                      isActive
                        ? 'bg-primary text-white dark:bg-accent dark:text-gray-900'
                        : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-900'
                    )
                  }
                >
                  {n.label}
                </NavLink>
              ))}
            </nav>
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
