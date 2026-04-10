// filename: src/pages/AuditLogPage.tsx
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Spinner } from '@/components/ui/Spinner'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

type AuditLogRow = {
  id: string
  timestamp: string
  user_mobile?: string
  action: string
  details?: string
  ip_address?: string
}

function normalizeLogs(data: unknown): AuditLogRow[] {
  if (!data || typeof data !== 'object') return []
  const o = data as { logs?: AuditLogRow[]; items?: AuditLogRow[] }
  return o.logs ?? o.items ?? []
}

export function AuditLogPage() {
  const [action, setAction] = useState('')
  const [userId, setUserId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const params = useMemo(
    () => ({
      ...(action.trim() ? { action: action.trim() } : {}),
      ...(userId.trim() ? { user_id: userId.trim() } : {}),
      ...(startDate ? { start_date: startDate } : {}),
      ...(endDate ? { end_date: endDate } : {}),
    }),
    [action, userId, startDate, endDate]
  )

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['audit-logs', params],
    queryFn: async () => {
      const { data } = await api.get<unknown>('/admin/audit-logs', { params })
      return normalizeLogs(data)
    },
  })

  const getActionBadge = (a: string) => {
    const colors: Record<string, string> = {
      create: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200',
      update: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200',
      delete: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
      login: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-200',
    }
    return colors[a] ?? 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
  }

  const inputClass =
    'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900'

  return (
    <div className="space-y-6" dir="rtl">
      <div className="text-right">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-50">لاگ عملیات</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">فیلترها به‌صورت پارامتر به API ارسال می‌شوند</p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950 md:grid-cols-4">
        <label className="block text-right text-sm">
          <span className="mb-1 block font-medium text-gray-700 dark:text-gray-300">نوع عملیات</span>
          <input
            className={inputClass}
            value={action}
            onChange={(e) => setAction(e.target.value)}
            placeholder="مثلاً login"
          />
        </label>
        <label className="block text-right text-sm">
          <span className="mb-1 block font-medium text-gray-700 dark:text-gray-300">شناسه کاربر</span>
          <input className={inputClass} value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="UUID" />
        </label>
        <label className="block text-right text-sm">
          <span className="mb-1 block font-medium text-gray-700 dark:text-gray-300">از تاریخ</span>
          <input type="date" className={inputClass} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        <label className="block text-right text-sm">
          <span className="mb-1 block font-medium text-gray-700 dark:text-gray-300">تا تاریخ</span>
          <input type="date" className={inputClass} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </label>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <Spinner size="lg" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">زمان</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">کاربر</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">عملیات</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">جزئیات</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                      {new Date(log.timestamp).toLocaleString('fa-IR')}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{log.user_mobile ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className={cn('inline-block rounded-full px-2 py-1 text-xs', getActionBadge(log.action))}>
                        {log.action}
                      </span>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {log.details ?? '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm" dir="ltr">
                      {log.ip_address ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {logs.length === 0 ? (
              <p className="p-6 text-center text-sm text-gray-500">رکوردی یافت نشد.</p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
