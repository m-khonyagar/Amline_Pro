// filename: src/components/layout/Header.tsx
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useThemeContext, themeButtonClass } from '@/contexts/ThemeContext'
import type { ThemeMode } from '@/contexts/ThemeContext'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/hooks/useAuth'

type HeaderProps = {
  onOpenSidebar?: () => void
  onOpenNotifications?: () => void
}

export function Header({ onOpenSidebar, onOpenNotifications }: HeaderProps) {
  const { t, i18n } = useTranslation()
  const { theme, setTheme } = useThemeContext()
  const { isAuthenticated, user } = useAuth()
  const isEn = i18n.language.startsWith('en')

  const cycle: ThemeMode[] = ['light', 'dark', 'system']

  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/90 backdrop-blur dark:border-gray-800 dark:bg-gray-950/90">
      <label className="sr-only">
        جستجو
        <input
          id="global-search"
          type="search"
          tabIndex={-1}
          autoComplete="off"
          className="sr-only"
          aria-label="جستجو در سایت (میانبر Ctrl+K)"
        />
      </label>
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="md:hidden"
          onClick={onOpenSidebar}
          aria-label="باز کردن منو"
        >
          ☰
        </Button>

        <Link
          to="/"
          className="flex items-center gap-2 font-bold text-primary dark:text-accent"
          aria-label={`${t('brand.name')} — ${t('nav.home')}`}
        >
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm text-white dark:bg-accent dark:text-gray-900">
            AML
          </span>
          <span className="hidden text-right sm:block">{t('brand.name')}</span>
        </Link>

        <nav
          className="hidden flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600 dark:text-gray-300 md:flex"
          aria-label="سرویس‌های عمومی"
        >
          <Link to="/inquiries" className="whitespace-nowrap hover:text-primary dark:hover:text-accent">
            استعلام‌ها
          </Link>
          <Link
            to="/commission-calculator"
            className="whitespace-nowrap hover:text-primary dark:hover:text-accent"
          >
            محاسبه کمیسیون
          </Link>
        </nav>

        {isAuthenticated ? (
          <nav
            className="hidden max-w-[min(100%,28rem)] flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600 dark:text-gray-300 md:flex"
            aria-label="میانبرهای حساب کاربری"
          >
            <Link to="/support" className="whitespace-nowrap hover:text-primary dark:hover:text-accent">
              پشتیبانی
            </Link>
            <Link to="/ratings" className="whitespace-nowrap hover:text-primary dark:hover:text-accent">
              امتیازدهی
            </Link>
            <Link to="/my-properties" className="whitespace-nowrap hover:text-primary dark:hover:text-accent">
              املاک من
            </Link>
            {user?.role === 'admin' ? (
              <Link
                to="/admin"
                className="whitespace-nowrap font-semibold text-primary hover:underline dark:text-accent"
              >
                پنل ادمین
              </Link>
            ) : null}
          </nav>
        ) : null}

        <div className="ms-auto flex items-center gap-1 sm:gap-2 rtl:space-x-reverse">
          <div className="hidden items-center gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-900 sm:flex">
            <button
              type="button"
              className={themeButtonClass(!isEn)}
              aria-pressed={!isEn}
              aria-label="زبان فارسی"
              onClick={() => void i18n.changeLanguage('fa')}
            >
              {t('lang.fa')}
            </button>
            <button
              type="button"
              className={themeButtonClass(isEn)}
              aria-pressed={isEn}
              aria-label="English language"
              onClick={() => void i18n.changeLanguage('en')}
            >
              {t('lang.en')}
            </button>
          </div>

          <div className="hidden items-center gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-900 sm:flex">
            {cycle.map((m) => (
              <button
                key={m}
                type="button"
                className={themeButtonClass(theme === m)}
                aria-pressed={theme === m}
                aria-label={m === 'light' ? 'تم روشن' : m === 'dark' ? 'تم تیره' : 'تم هماهنگ با سیستم'}
                onClick={() => setTheme(m)}
              >
                {m === 'light' ? 'روشن' : m === 'dark' ? 'تیره' : 'سیستم'}
              </button>
            ))}
          </div>

          <Button
            id="notifications"
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenNotifications}
            aria-label="اعلان‌ها"
          >
            🔔
          </Button>

          <Link
            to={isAuthenticated ? '/account' : '/login'}
            className={cn(
              'hidden min-h-[2rem] items-center justify-center rounded-xl bg-accent px-3 text-sm font-medium text-accent-foreground transition-colors hover:bg-[#c19f2d] sm:inline-flex dark:text-gray-900'
            )}
            aria-label="پروفایل"
          >
            {user?.full_name || user?.mobile || (isAuthenticated ? 'حساب' : 'ورود')}
          </Link>
        </div>
      </div>
    </header>
  )
}
