// filename: src/components/layout/AdminSidebar.tsx
import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'

const items: { to: string; label: string; icon: string }[] = [
  { to: '/admin/reports', label: 'گزارشات', icon: '📊' },
  { to: '/admin/users', label: 'کاربران', icon: '👤' },
  { to: '/admin/contracts', label: 'قراردادها', icon: '📄' },
  { to: '/admin/review', label: 'صف بررسی', icon: '✅' },
  { to: '/admin/audit', label: 'لاگ عملیات', icon: '📋' },
]

export function AdminSidebar() {
  return (
    <nav className="flex flex-col gap-1" aria-label="منوی مدیریت">
      {items.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium',
              isActive
                ? 'bg-primary text-white dark:bg-accent dark:text-gray-900'
                : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-900'
            )
          }
        >
          <span aria-hidden>{n.icon}</span>
          {n.label}
        </NavLink>
      ))}
    </nav>
  )
}
