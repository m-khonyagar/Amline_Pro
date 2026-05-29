// filename: src/pages/admin/AdminDashboardPage.tsx
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  ArrowTrendingUpIcon,
  BuildingOffice2Icon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  Squares2X2Icon,
  TicketIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline'
import { Spinner } from '@/components/ui/Spinner'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

type SummaryResponse = {
  users: { total: number; active: number; new_today: number }
  contracts: {
    total: number
    by_status: Record<string, number>
    total_rent_signed: number
    total_commission: number
  }
  support: { open_tickets: number }
  review: { pending: number }
}

const quickLinks: { to: string; label: string; desc: string }[] = [
  { to: '/admin/analytics', label: 'تحلیل و آمار', desc: 'رشد کاربران و قراردادها' },
  { to: '/admin/finance', label: 'مدیریت مالی', desc: 'کیف پول و تراکنش‌ها' },
  { to: '/admin/properties', label: 'مدیریت املاک', desc: 'بررسی و تأیید آگهی‌ها' },
  { to: '/admin/support', label: 'پشتیبانی', desc: 'تیکت‌ها و نیازمندی‌ها' },
  { to: '/admin/blog', label: 'وبلاگ CMS', desc: 'انتشار مقالات' },
  { to: '/admin/workspace/market', label: 'بازار (پیش‌نمایش)', desc: 'آگهی‌ها و جستجو' },
  { to: '/admin/workspace/contracts', label: 'قراردادها', desc: 'قراردادهای کاربری' },
  { to: '/advisor', label: 'پنل مشاور', desc: 'داشبورد مشاور' },
]

function StatCard({
  title,
  value,
  sub,
  icon,
  className,
}: {
  title: string
  value: string | number
  sub?: string
  icon: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-950',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{title}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-gray-900 dark:text-gray-50">{value}</p>
          {sub ? <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{sub}</p> : null}
        </div>
        <span className="rounded-xl bg-primary/10 p-2 text-primary dark:bg-accent/15 dark:text-accent">{icon}</span>
      </div>
    </div>
  )
}

export function AdminDashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-dashboard-summary'],
    queryFn: async () => {
      const { data: d } = await api.get<SummaryResponse>('/admin/reports/summary')
      return d
    },
  })

  return (
    <div className="space-y-8" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-50">پیشخان مدیریت</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          نمای یکپارچه از وضعیت پلتفرم و میانبر به تمام بخش‌ها
        </p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : isError ? (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          بارگذاری آمار ناموفق بود. اتصال API و نقش ادمین را بررسی کنید.
        </p>
      ) : data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title="کاربران"
            value={data.users.total.toLocaleString('fa-IR')}
            sub={`فعال: ${data.users.active.toLocaleString('fa-IR')} · جدید امروز: ${data.users.new_today.toLocaleString('fa-IR')}`}
            icon={<UserGroupIcon className="h-6 w-6" aria-hidden />}
          />
          <StatCard
            title="قراردادها"
            value={data.contracts.total.toLocaleString('fa-IR')}
            sub={`کمیسیون کل: ${(data.contracts.total_commission / 1_000_000).toLocaleString('fa-IR')} میلیون ریال`}
            icon={<DocumentTextIcon className="h-6 w-6" aria-hidden />}
          />
          <StatCard
            title="صف بررسی"
            value={data.review.pending.toLocaleString('fa-IR')}
            sub="در انتظار تأیید"
            icon={<ClipboardDocumentListIcon className="h-6 w-6" aria-hidden />}
          />
          <StatCard
            title="تیکت باز"
            value={data.support.open_tickets.toLocaleString('fa-IR')}
            sub="پشتیبانی"
            icon={<TicketIcon className="h-6 w-6" aria-hidden />}
          />
          <StatCard
            title="جمع اجاره (امضاشده)"
            value={(data.contracts.total_rent_signed / 1_000_000).toLocaleString('fa-IR')}
            sub="میلیون ریال"
            icon={<BuildingOffice2Icon className="h-6 w-6" aria-hidden />}
          />
          <StatCard
            title="رشد عملیات"
            value="—"
            sub="گزارش تفصیلی در بخش گزارشات"
            icon={<ArrowTrendingUpIcon className="h-6 w-6" aria-hidden />}
          />
        </div>
      ) : null}

      <div>
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-gray-50">
          <Squares2X2Icon className="h-5 w-5 text-primary dark:text-accent" aria-hidden />
          دسترسی سریع به پلتفرم
        </h2>
        <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">
          همان تجربهٔ کاربری سایت، داخل قالب پنل ادمین — برای تست و پشتیبانی.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quickLinks.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="group rounded-2xl border border-gray-200 bg-white p-4 transition-colors hover:border-primary/40 hover:bg-primary/[0.03] dark:border-gray-800 dark:bg-gray-950 dark:hover:border-accent/40"
            >
              <p className="font-medium text-gray-900 group-hover:text-primary dark:text-gray-100 dark:group-hover:text-accent">
                {l.label}
              </p>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{l.desc}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
