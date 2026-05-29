// filename: src/pages/admin/AdminAgenciesPage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { PaginationBar } from '@/components/admin/PaginationBar'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

type Agency = {
  id: string
  name: string
  status: string
  registration_number?: string | null
  commission_rate?: number
  created_at: string
}

export function AdminAgenciesPage() {
  const { showToast } = useToast()
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const limit = 20

  const { data, isLoading } = useQuery({
    queryKey: ['admin-agencies', page, search],
    queryFn: async () => {
      const { data: d } = await api.get<{ agencies: Agency[]; total: number }>('/admin/agencies', {
        params: { page, limit, search: search || undefined },
      })
      return d
    },
  })

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await api.patch(`/admin/agencies/${id}/status`, { status })
    },
    onSuccess: () => {
      showToast('وضعیت آژانس به‌روزرسانی شد', 'success')
      void qc.invalidateQueries({ queryKey: ['admin-agencies'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / limit))

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">مدیریت آژانس‌ها</h1>
          <p className="text-sm text-gray-600 dark:text-gray-300">تأیید، تعلیق و نظارت بر آژانس‌های املاک</p>
        </div>
        <input
          placeholder="جستجو..."
          className="rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {(data?.agencies ?? []).map((a) => (
              <div
                key={a.id}
                className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800 dark:bg-gray-950"
              >
                <div>
                  <p className="font-semibold">{a.name}</p>
                  <p className="text-xs text-gray-500">{a.registration_number ?? '—'}</p>
                  <span
                    className={cn(
                      'mt-1 inline-block rounded-full px-2 py-0.5 text-xs',
                      a.status === 'active' && 'bg-green-100 text-green-800',
                      a.status === 'pending' && 'bg-yellow-100 text-yellow-800',
                      a.status === 'suspended' && 'bg-red-100 text-red-800'
                    )}
                  >
                    {a.status}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {a.status !== 'active' && (
                    <Button type="button" size="sm" onClick={() => statusMutation.mutate({ id: a.id, status: 'active' })}>
                      فعال‌سازی
                    </Button>
                  )}
                  {a.status !== 'suspended' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => statusMutation.mutate({ id: a.id, status: 'suspended' })}
                    >
                      تعلیق
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <PaginationBar page={page} pages={totalPages} total={data?.total ?? 0} onPageChange={setPage} />
        </>
      )}
    </div>
  )
}
