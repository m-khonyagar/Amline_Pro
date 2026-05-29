// filename: src/components/layout/Sidebar.tsx
import { NavLink } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'

const links = [
  { to: '/', label: 'خانه' },
  { to: '/market', label: 'بازار' },
  { to: '/contracts', label: 'قراردادها' },
  { to: '/inquiries', label: 'استعلام‌ها' },
  { to: '/commission-calculator', label: 'محاسبه کمیسیون' },
  { to: '/support', label: 'پشتیبانی' },
  { to: '/ratings', label: 'امتیازدهی' },
  { to: '/my-properties', label: 'املاک من' },
  { to: '/wallet', label: 'کیف پول' },
  { to: '/need', label: 'ثبت نیاز' },
  { to: '/listing', label: 'ثبت آگهی' },
  { to: '/blog', label: 'وبلاگ' },
  { to: '/notifications', label: 'اعلان‌ها' },
  { to: '/advisor', label: 'پنل مشاور' },
]

type SidebarProps = {
  open: boolean
  onClose: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { user } = useAuth()
  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/40 transition-opacity md:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
        aria-hidden={!open}
        onClick={onClose}
      />
      <aside
        className={cn(
          'fixed inset-y-0 right-0 z-50 w-72 max-w-[85vw] border-l border-gray-200 bg-white shadow-xl transition-transform dark:border-gray-800 dark:bg-gray-950 md:static md:z-0 md:flex md:w-56 md:translate-x-0 md:border-l-0 md:bg-transparent md:shadow-none',
          open ? 'translate-x-0' : 'translate-x-full md:translate-x-0'
        )}
      >
        <nav className="flex h-full flex-col gap-1 p-4" aria-label="ناوبری اصلی">
          <p className="mb-2 text-xs font-medium text-gray-500">منو</p>
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary/10 text-primary dark:bg-accent/15 dark:text-accent'
                    : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-900'
                )
              }
              end={l.to === '/'}
            >
              {l.label}
            </NavLink>
          ))}
          {user?.role === 'agent' || user?.role === 'admin' ? (
            <NavLink
              to="/advisor"
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary/10 text-primary dark:bg-accent/15 dark:text-accent'
                    : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-900'
                )
              }
            >
              پنل مشاور
            </NavLink>
          ) : null}
          {user?.role === 'admin' ? (
            <NavLink
              to="/admin"
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'rounded-xl px-3 py-2 text-sm font-semibold transition-colors',
                  isActive
                    ? 'bg-primary text-white dark:bg-accent dark:text-gray-900'
                    : 'text-primary hover:bg-primary/10 dark:text-accent dark:hover:bg-accent/10'
                )
              }
            >
              پنل ادمین
            </NavLink>
          ) : null}
        </nav>
      </aside>
    </>
  )
}
