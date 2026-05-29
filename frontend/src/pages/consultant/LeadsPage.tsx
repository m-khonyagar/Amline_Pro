// filename: src/pages/consultant/LeadsPage.tsx
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

type Visit = {
  id: string
  client_name: string
  client_mobile: string
  property_address: string
  scheduled_at: string
  status: string
  notes?: string | null
}

const statusFa: Record<string, string> = {
  scheduled: 'برنامه‌ریزی‌شده',
  completed: 'انجام‌شده',
  cancelled: 'لغو',
  no_show: 'عدم حضور',
}

export function LeadsPage() {
  const { showToast } = useToast()
  const qc = useQueryClient()

  const { data: visits = [], isLoading } = useQuery({
    queryKey: ['consultant-leads'],
    queryFn: async () => {
      const { data } = await api.get<{ visits: Visit[] }>('/consultant/visits', { params: { limit: 50 } })
      return data.visits
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await api.patch(`/consultant/visits/${id}/status`, { status })
    },
    onSuccess: () => {
      showToast('وضعیت به‌روزرسانی شد', 'success')
      void qc.invalidateQueries({ queryKey: ['consultant-leads'] })
    },
    onError: (e) => {
      showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error')
    },
  })

  return (
    <div className="space-y-4" dir="rtl">
      <div>
        <h2 className="text-xl font-bold">سرنخ‌ها و بازدیدها</h2>
        <p className="text-sm text-gray-500">مدیریت مشتریان و بازدیدهای برنامه‌ریزی‌شده</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : visits.length === 0 ? (
        <Card>
          <p className="text-sm text-gray-500">سرنخی ثبت نشده. از تقویم بازدید، بازدید جدید اضافه کنید.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {visits.map((v) => (
            <Card key={v.id}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="text-right">
                  <CardTitle className="text-base">{v.client_name}</CardTitle>
                  <p dir="ltr" className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                    {v.client_mobile}
                  </p>
                  <p className="mt-1 text-sm">{v.property_address}</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {new Date(v.scheduled_at).toLocaleString('fa-IR')}
                  </p>
                  <span
                    className={cn(
                      'mt-2 inline-block rounded-full px-2 py-0.5 text-xs',
                      v.status === 'scheduled' && 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200',
                      v.status === 'completed' && 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200',
                      v.status === 'cancelled' && 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                    )}
                  >
                    {statusFa[v.status] ?? v.status}
                  </span>
                </div>
                {v.status === 'scheduled' && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => updateMutation.mutate({ id: v.id, status: 'completed' })}
                      loading={updateMutation.isPending}
                    >
                      انجام شد
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => updateMutation.mutate({ id: v.id, status: 'cancelled' })}
                    >
                      لغو
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
