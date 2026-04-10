// filename: src/components/layout/BottomNav.tsx
import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'

const items = [
  { to: '/', label: 'خانه', icon: '🏠' },
  { to: '/market', label: 'بازار', icon: '🏙️' },
  { to: '/contracts', label: 'قراردادها', icon: '📄' },
  { to: '/account', label: 'حساب', icon: '👤' },
]

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="ناوبری موبایل">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cn(
              'flex flex-1 flex-col items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-medium transition-colors',
              isActive ? 'text-primary dark:text-accent' : 'text-gray-500 dark:text-gray-400'
            )
          }
          end={item.to === '/'}
        >
          <span className="text-lg" aria-hidden>
            {item.icon}
          </span>
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
