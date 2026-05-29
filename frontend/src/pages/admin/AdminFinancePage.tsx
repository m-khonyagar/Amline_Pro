// filename: src/pages/admin/AdminFinancePage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { PaginationBar } from '@/components/admin/PaginationBar'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'
import { formatPrice } from '@/lib/utils'

export function AdminFinancePage() {
  const { showToast } = useToast()
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [userId, setUserId] = useState('')
  const [amount, setAmount] = useState('')
  const [desc, setDesc] = useState('')
  const limit = 20

  const { data: summary, isLoading: loadingSummary } = useQuery({
    queryKey: ['admin-finance-summary'],
    queryFn: async () => {
      const { data } = await api.get<{
        total_balance: number
        total_wallets: number
        pending_withdrawals: number
      }>('/admin/finance/summary')
      return data
    },
  })

  const { data: wallets, isLoading } = useQuery({
    queryKey: ['admin-wallets', page],
    queryFn: async () => {
      const { data } = await api.get<{ wallets: { id: string; user_id: string; balance: number }[]; total: number }>(
        '/admin/finance/wallets',
        { params: { page, limit } }
      )
      return data
    },
  })

  const adjustMutation = useMutation({
    mutationFn: async () => {
      await api.post('/admin/finance/wallet-adjust', {
        user_id: userId.trim(),
        amount: Number(amount),
        description: desc.trim() || 'تنظیم دستی',
        tx_type: 'credit',
      })
    },
    onSuccess: () => {
      showToast('موجودی تنظیم شد', 'success')
      setUserId('')
      setAmount('')
      setDesc('')
      void qc.invalidateQueries({ queryKey: ['admin-wallets'] })
      void qc.invalidateQueries({ queryKey: ['admin-finance-summary'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  const totalPages = Math.max(1, Math.ceil((wallets?.total ?? 0) / limit))

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold">مدیریت مالی</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">کیف پول‌ها، تراکنش‌ها و تنظیم موجودی</p>
      </div>

      {loadingSummary ? (
        <Spinner />
      ) : summary ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
            <p className="text-xs text-gray-500">مجموع موجودی</p>
            <p className="mt-1 text-xl font-bold">{formatPrice(summary.total_balance)}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
            <p className="text-xs text-gray-500">تعداد کیف پول</p>
            <p className="mt-1 text-xl font-bold">{summary.total_wallets.toLocaleString('fa-IR')}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
            <p className="text-xs text-gray-500">تسویه در انتظار</p>
            <p className="mt-1 text-xl font-bold">{formatPrice(summary.pending_withdrawals)}</p>
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
        <h2 className="font-semibold">شارژ دستی کیف پول</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-4">
          <input
            placeholder="شناسه کاربر"
            className="rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
          />
          <input
            placeholder="مبلغ (ریال)"
            className="rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
          />
          <input
            placeholder="توضیح"
            className="rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
          <Button type="button" loading={adjustMutation.isPending} onClick={() => adjustMutation.mutate()}>
            اعمال
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-gray-800">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-4 py-3 text-right font-medium">کاربر</th>
                  <th className="px-4 py-3 text-right font-medium">موجودی</th>
                </tr>
              </thead>
              <tbody>
                {(wallets?.wallets ?? []).map((w) => (
                  <tr key={w.id} className="border-t border-gray-100 dark:border-gray-800">
                    <td className="px-4 py-3 font-mono text-xs">{w.user_id}</td>
                    <td className="px-4 py-3">{formatPrice(w.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} pages={totalPages} total={wallets?.total ?? 0} onPageChange={setPage} />
        </>
      )}
    </div>
  )
}
