// filename: src/pages/admin/AdminAnalyticsPage.tsx
import { useQuery } from '@tanstack/react-query'
import { Spinner } from '@/components/ui/Spinner'
import api from '@/lib/api'
import { formatPrice } from '@/lib/utils'

export function AdminAnalyticsPage() {
  const { data: overview, isLoading } = useQuery({
    queryKey: ['admin-analytics-overview'],
    queryFn: async () => {
      const { data } = await api.get<{
        period_days: number
        users: { total: number; new: number; active: number }
        contracts: { total: number; new: number; signed: number }
        finance: { total_balance: number; pending_withdrawals: number }
        support: { open_tickets: number }
        agencies: { total: number; pending: number }
        properties: { total: number }
      }>('/admin/analytics/overview')
      return data
    },
  })

  const { data: userGrowth } = useQuery({
    queryKey: ['admin-analytics-growth'],
    queryFn: async () => {
      const { data } = await api.get<{ growth: { day: string; count: number }[] }>('/admin/analytics/user-growth')
      return data.growth ?? []
    },
  })

  const { data: contractStats } = useQuery({
    queryKey: ['admin-analytics-contracts'],
    queryFn: async () => {
      const { data } = await api.get<{ by_status: Record<string, number>; total_commission: number }>(
        '/admin/analytics/contract-stats'
      )
      return data
    },
  })

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold">تحلیل و آمار</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">نمای تحلیلی از رشد و عملکرد پلتفرم</p>
      </div>

      {overview ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="کاربران"
            value={overview.users.total.toLocaleString('fa-IR')}
            sub={`جدید (${overview.period_days} روز): ${overview.users.new}`}
          />
          <StatCard
            title="قراردادها"
            value={overview.contracts.total.toLocaleString('fa-IR')}
            sub={`امضاشده: ${overview.contracts.signed}`}
          />
          <StatCard title="املاک" value={overview.properties.total.toLocaleString('fa-IR')} sub={`آژانس: ${overview.agencies.total}`} />
          <StatCard title="موجودی کل" value={formatPrice(overview.finance.total_balance)} sub={`تیکت باز: ${overview.support.open_tickets}`} />
        </div>
      ) : null}

      {userGrowth && userGrowth.length > 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
          <h2 className="font-semibold">رشد کاربران (روزانه)</h2>
          <div className="mt-4 space-y-2">
            {userGrowth.slice(-10).map((g) => (
              <div key={g.day} className="flex items-center gap-3">
                <span className="w-24 text-xs text-gray-500">{g.day}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                  <div
                    className="h-full rounded-full bg-primary dark:bg-accent"
                    style={{ width: `${Math.min(100, (g.count / Math.max(1, ...userGrowth.map((x) => x.count))) * 100)}%` }}
                  />
                </div>
                <span className="w-8 text-xs tabular-nums">{g.count}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {contractStats ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
            <h2 className="font-semibold">قراردادها بر اساس وضعیت</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {Object.entries(contractStats.by_status ?? {}).map(([k, v]) => (
                <li key={k} className="flex justify-between">
                  <span>{k}</span>
                  <span className="font-medium">{v.toLocaleString('fa-IR')}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
            <h2 className="font-semibold">کمیسیون کل</h2>
            <p className="mt-3 text-2xl font-bold text-primary dark:text-accent">
              {formatPrice(contractStats.total_commission ?? 0)}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function StatCard({ title, value, sub }: { title: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
      <p className="text-xs text-gray-500">{title}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {sub ? <p className="mt-1 text-xs text-gray-500">{sub}</p> : null}
    </div>
  )
}
