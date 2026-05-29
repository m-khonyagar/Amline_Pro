// filename: src/pages/consultant/ConsultantDashboard.tsx
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import api from '@/lib/api'
import { formatPrice } from '@/lib/utils'

export function ConsultantDashboard() {
  const { data: visits, isLoading: loadingVisits } = useQuery({
    queryKey: ['consultant-visits-summary'],
    queryFn: async () => {
      const { data } = await api.get<{ visits: { status: string; scheduled_at: string }[]; total: number }>(
        '/consultant/visits',
        { params: { limit: 100 } }
      )
      return data
    },
  })

  const { data: wallet, isLoading: loadingWallet } = useQuery({
    queryKey: ['consultant-wallet'],
    queryFn: async () => {
      const { data } = await api.get<{ balance: number; available: number; pending_withdraw: number }>(
        '/consultant/wallet'
      )
      return data
    },
  })

  const { data: progress } = useQuery({
    queryKey: ['consultant-academy-progress'],
    queryFn: async () => {
      const { data } = await api.get<{ total_completed: number; completion_rate: number }>(
        '/consultant/academy/my-progress'
      )
      return data
    },
  })

  const today = new Date().toISOString().slice(0, 10)
  const todayVisits =
    visits?.visits.filter((v) => v.scheduled_at.startsWith(today) && v.status !== 'cancelled').length ?? 0
  const newLeads = visits?.visits.filter((v) => v.status === 'scheduled').length ?? 0

  const stats = [
    { label: 'سرنخ فعال', value: loadingVisits ? '…' : newLeads.toLocaleString('fa-IR'), link: '/advisor/leads' },
    { label: 'بازدید امروز', value: loadingVisits ? '…' : todayVisits.toLocaleString('fa-IR'), link: '/advisor/calendar' },
    {
      label: 'موجودی کیف پول',
      value: loadingWallet ? '…' : formatPrice(wallet?.available ?? 0),
      link: '/advisor/commissions',
    },
    {
      label: 'دوره تکمیل‌شده',
      value: progress ? progress.total_completed.toLocaleString('fa-IR') : '—',
      link: '/advisor/academy',
    },
  ]

  return (
    <div className="space-y-6" dir="rtl">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} to={s.link}>
            <Card className="transition-colors hover:border-primary/40 dark:hover:border-accent/40">
              <p className="text-sm text-gray-500">{s.label}</p>
              <p className="mt-2 text-2xl font-bold text-primary dark:text-accent">{s.value}</p>
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <h3 className="font-semibold text-gray-900 dark:text-gray-50">میانبرهای سریع</h3>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { to: '/advisor/listings', label: 'آگهی‌های من' },
            { to: '/advisor/withdraw', label: 'درخواست تسویه' },
            { to: '/advisor/messages', label: 'پیام‌ها' },
            { to: '/advisor/team', label: 'مدیریت تیم' },
            { to: '/advisor/collaborations', label: 'همکاری‌ها' },
            { to: '/advisor/profile', label: 'پروفایل' },
          ].map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium transition-colors hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-900"
            >
              {l.label}
            </Link>
          ))}
        </div>
      </Card>

      {(loadingVisits || loadingWallet) && (
        <div className="flex justify-center py-4">
          <Spinner />
        </div>
      )}
    </div>
  )
}
