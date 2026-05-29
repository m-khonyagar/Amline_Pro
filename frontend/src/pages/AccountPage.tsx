// filename: src/pages/AccountPage.tsx
import { Link } from 'react-router-dom'
import { Card, CardTitle } from '@/components/ui/Card'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/Button'

const items = [
  { to: '/contracts', label: 'قراردادهای من', desc: 'مشاهده و مدیریت قراردادها' },
  { to: '/wallet', label: 'کیف پول', desc: 'موجودی و تراکنش‌ها' },
  { to: '/notifications', label: 'اعلان‌ها', desc: 'پیام‌ها و به‌روزرسانی‌ها' },
  { to: '/support', label: 'پشتیبانی و تیکت', desc: 'ارتباط با تیم پشتیبانی' },
  { to: '/ratings', label: 'امتیازدهی به مشاور', desc: 'ثبت تجربه پس از قرارداد' },
  { to: '/my-properties', label: 'املاک من', desc: 'ثبت و ویرایش املاک' },
  { to: '/need', label: 'ثبت نیاز', desc: 'ثبت نیازمندی خرید یا اجاره' },
  { to: '/listing', label: 'ثبت آگهی', desc: 'انتشار آگهی فروش یا اجاره' },
  { to: '/blog', label: 'وبلاگ و راهنما', desc: 'مقالات و اخبار' },
]

export function AccountPage() {
  const { user, isAuthenticated, logout } = useAuth()

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="text-right">
        <h1 className="text-2xl font-bold">حساب من</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
          {isAuthenticated ? user?.mobile : 'برای دسترسی کامل وارد شوید'}
        </p>
      </div>

      <Card>
        <CardTitle className="text-right">پروفایل</CardTitle>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-right text-sm">
            <p className="font-medium">{user?.full_name || 'کاربر'}</p>
            <p dir="ltr" className="text-gray-600 dark:text-gray-300">
              {user?.mobile}
            </p>
          </div>
          {isAuthenticated ? (
            <Button type="button" variant="outline" size="sm" onClick={logout}>
              خروج
            </Button>
          ) : (
            <Link to="/login">
              <Button size="sm">ورود</Button>
            </Link>
          )}
        </div>
      </Card>

      <nav data-acc className="space-y-2" aria-label="حساب کاربری">
        {items.map((it) => (
          <Link
            key={it.to}
            to={it.to}
            className="flex flex-col rounded-2xl border border-gray-200 bg-white p-4 text-right transition-colors hover:border-primary/40 dark:border-gray-800 dark:bg-gray-900/60"
          >
            <span className="font-semibold text-gray-900 dark:text-gray-100">{it.label}</span>
            <span className="text-sm text-gray-600 dark:text-gray-300">{it.desc}</span>
          </Link>
        ))}
        <Link
          to="/notifications"
          className="flex flex-col rounded-2xl border border-gray-200 bg-white p-4 text-right transition-colors hover:border-primary/40 dark:border-gray-800 dark:bg-gray-900/60"
        >
          <span className="font-semibold text-gray-900 dark:text-gray-100">اعلان‌ها</span>
          <span className="text-sm text-gray-600 dark:text-gray-300">مدیریت اعلان‌های حساب</span>
        </Link>
      </nav>
    </div>
  )
}
