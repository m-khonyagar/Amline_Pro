// filename: src/pages/admin/AdminSettingsPage.tsx
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'

type SettingValue = { value: unknown; description?: string }
type Campaign = { id: string; name: string; code: string; status: string; discount_value: number }

export function AdminSettingsPage() {
  const { showToast } = useToast()
  const qc = useQueryClient()

  const { data: settings, isLoading } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => {
      const { data } = await api.get<{ settings: Record<string, SettingValue> }>('/admin/settings')
      return data.settings
    },
  })

  const { data: campaigns = [] } = useQuery({
    queryKey: ['admin-campaigns'],
    queryFn: async () => {
      const { data } = await api.get<{ campaigns: Campaign[] }>('/admin/campaigns')
      return data.campaigns ?? []
    },
  })

  const initMutation = useMutation({
    mutationFn: async () => {
      await api.post('/admin/settings/initialize')
    },
    onSuccess: () => {
      showToast('تنظیمات پیش‌فرض بارگذاری شد', 'success')
      void qc.invalidateQueries({ queryKey: ['admin-settings'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  const activateMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/admin/campaigns/${id}/activate`)
    },
    onSuccess: () => {
      showToast('کمپین فعال شد', 'success')
      void qc.invalidateQueries({ queryKey: ['admin-campaigns'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" />
      </div>
    )
  }

  const entries = Object.entries(settings ?? {})

  return (
    <div className="space-y-8" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">تنظیمات سیستم</h1>
          <p className="text-sm text-gray-600 dark:text-gray-300">پیکربندی پلتفرم و کمپین‌های تخفیف</p>
        </div>
        <Button type="button" variant="outline" loading={initMutation.isPending} onClick={() => initMutation.mutate()}>
          بارگذاری پیش‌فرض
        </Button>
      </div>

      <div className="rounded-2xl border border-gray-200 dark:border-gray-800">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 dark:bg-gray-900">
            <tr>
              <th className="px-4 py-3 text-right">کلید</th>
              <th className="px-4 py-3 text-right">مقدار</th>
            </tr>
          </thead>
          <tbody>
            {entries.map(([key, val]) => (
              <tr key={key} className="border-t border-gray-100 dark:border-gray-800">
                <td className="px-4 py-3 font-mono text-xs">{key}</td>
                <td className="px-4 py-3">
                  <pre className="max-w-lg overflow-x-auto text-xs">{JSON.stringify(val.value, null, 2)}</pre>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h2 className="text-lg font-semibold">کمپین‌های تخفیف</h2>
        {campaigns.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">کمپینی ثبت نشده است.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {campaigns.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 p-3 dark:border-gray-800"
              >
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-gray-500">
                    {c.code} · {c.discount_value}% · {c.status}
                  </p>
                </div>
                {c.status !== 'active' && (
                  <Button type="button" size="sm" onClick={() => activateMutation.mutate(c.id)}>
                    فعال‌سازی
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
