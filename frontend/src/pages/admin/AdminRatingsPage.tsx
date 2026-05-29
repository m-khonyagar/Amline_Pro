// filename: src/pages/admin/AdminRatingsPage.tsx
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'

type Rating = {
  id: string
  agent_id: string
  user_id: string
  score: number
  comment?: string | null
  is_hidden: boolean
  created_at: string
}

export function AdminRatingsPage() {
  const { showToast } = useToast()
  const qc = useQueryClient()

  const { data: ratings = [], isLoading } = useQuery({
    queryKey: ['admin-ratings'],
    queryFn: async () => {
      const { data } = await api.get<{ ratings: Rating[] }>('/admin/ratings')
      return data.ratings
    },
  })

  const hideMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/admin/ratings/${id}/hide`)
    },
    onSuccess: () => {
      showToast('امتیاز مخفی شد', 'success')
      void qc.invalidateQueries({ queryKey: ['admin-ratings'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/admin/ratings/${id}`)
    },
    onSuccess: () => {
      showToast('امتیاز حذف شد', 'success')
      void qc.invalidateQueries({ queryKey: ['admin-ratings'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold">مدیریت امتیازها</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">بررسی و نظارت بر نظرات کاربران</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : ratings.length === 0 ? (
        <p className="text-sm text-gray-500">امتیازی ثبت نشده است.</p>
      ) : (
        <div className="space-y-3">
          {ratings.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">⭐ {r.score}/5</p>
                  {r.comment ? <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{r.comment}</p> : null}
                  <p className="mt-1 text-xs text-gray-500">
                    مشاور: {r.agent_id} · کاربر: {r.user_id}
                  </p>
                  {r.is_hidden ? <span className="text-xs text-red-500">مخفی</span> : null}
                </div>
                <div className="flex gap-2">
                  {!r.is_hidden && (
                    <Button type="button" size="sm" variant="outline" onClick={() => hideMutation.mutate(r.id)}>
                      مخفی
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="danger" onClick={() => deleteMutation.mutate(r.id)}>
                    حذف
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
