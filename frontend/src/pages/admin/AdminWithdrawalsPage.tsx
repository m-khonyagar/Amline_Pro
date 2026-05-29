// filename: src/pages/admin/AdminWithdrawalsPage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { PaginationBar } from '@/components/admin/PaginationBar'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'
import { formatPrice } from '@/lib/utils'

type Withdrawal = {
  id: string
  consultant_id: string
  amount: number
  sheba_number: string
  status: string
  created_at: string
}

export function AdminWithdrawalsPage() {
  const { showToast } = useToast()
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const limit = 20

  const { data, isLoading } = useQuery({
    queryKey: ['admin-withdrawals', page],
    queryFn: async () => {
      const { data: d } = await api.get<{ withdrawals: Withdrawal[]; total: number }>('/admin/withdrawals', {
        params: { page, limit, status: 'pending' },
      })
      return d
    },
  })

  const processMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'approve' | 'reject' }) => {
      await api.post(`/admin/withdrawals/${id}/process`, {
        action,
        rejection_reason: action === 'reject' ? 'رد توسط ادمین' : undefined,
        bank_ref_id: action === 'approve' ? `REF-${Date.now()}` : undefined,
      })
    },
    onSuccess: () => {
      showToast('درخواست پردازش شد', 'success')
      void qc.invalidateQueries({ queryKey: ['admin-withdrawals'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / limit))

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold">مدیریت تسویه حساب</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">بررسی و تأیید درخواست‌های برداشت مشاوران</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : (data?.withdrawals ?? []).length === 0 ? (
        <p className="text-sm text-gray-500">درخواست در انتظاری وجود ندارد.</p>
      ) : (
        <>
          <div className="space-y-3">
            {(data?.withdrawals ?? []).map((w) => (
              <div
                key={w.id}
                className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800 dark:bg-gray-950"
              >
                <div>
                  <p className="font-semibold">{formatPrice(w.amount)}</p>
                  <p className="text-xs text-gray-500">مشاور: {w.consultant_id}</p>
                  <p dir="ltr" className="text-xs text-gray-500">
                    {w.sheba_number}
                  </p>
                  <p className="text-xs text-gray-400">{new Date(w.created_at).toLocaleString('fa-IR')}</p>
                </div>
                <div className="flex gap-2">
                  <Button type="button" size="sm" onClick={() => processMutation.mutate({ id: w.id, action: 'approve' })}>
                    تأیید
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => processMutation.mutate({ id: w.id, action: 'reject' })}
                  >
                    رد
                  </Button>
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
