// filename: src/pages/admin/AdminSystemPage.tsx
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'

type FeatureFlag = { key: string; value?: { enabled?: boolean }; description?: string | null }

export function AdminSystemPage() {
  const { showToast } = useToast()
  const qc = useQueryClient()

  const { data: flags = [], isLoading } = useQuery({
    queryKey: ['admin-feature-flags'],
    queryFn: async () => {
      const { data } = await api.get<{ flags: FeatureFlag[] }>('/admin/system/feature-flags')
      return data.flags ?? []
    },
  })

  const toggleMutation = useMutation({
    mutationFn: async ({ key, enabled }: { key: string; enabled: boolean }) => {
      await api.put(`/admin/system/feature-flags/${key}`, { enabled })
    },
    onSuccess: () => {
      showToast('فلگ به‌روزرسانی شد', 'success')
      void qc.invalidateQueries({ queryKey: ['admin-feature-flags'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  const maintenanceMutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      await api.post('/admin/system/maintenance', null, {
        params: { enabled, message: enabled ? 'در حال به‌روزرسانی' : 'سیستم فعال است' },
      })
    },
    onSuccess: (_, enabled) => {
      showToast(enabled ? 'حالت تعمیر فعال شد' : 'حالت تعمیر غیرفعال شد', 'success')
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold">سیستم و امنیت</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">فلگ‌های قابلیت و حالت تعمیر</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="outline" loading={maintenanceMutation.isPending} onClick={() => maintenanceMutation.mutate(true)}>
          فعال‌سازی تعمیر
        </Button>
        <Button type="button" loading={maintenanceMutation.isPending} onClick={() => maintenanceMutation.mutate(false)}>
          خروج از تعمیر
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : flags.length === 0 ? (
        <p className="text-sm text-gray-500">فلگی تعریف نشده است.</p>
      ) : (
        <div className="space-y-2">
          {flags.map((f) => {
            const enabled = f.value?.enabled ?? false
            return (
            <div
              key={f.key}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 p-4 dark:border-gray-800"
            >
              <div>
                <p className="font-mono text-sm">{f.key}</p>
                {f.description ? <p className="text-xs text-gray-500">{f.description}</p> : null}
              </div>
              <Button
                type="button"
                size="sm"
                variant={enabled ? 'outline' : 'primary'}
                onClick={() => toggleMutation.mutate({ key: f.key.replace(/^feature_/, ''), enabled: !enabled })}
              >
                {enabled ? 'غیرفعال' : 'فعال'}
              </Button>
            </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
