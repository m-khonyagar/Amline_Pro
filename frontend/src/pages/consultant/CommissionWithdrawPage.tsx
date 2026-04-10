// filename: src/pages/consultant/CommissionWithdrawPage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'

type WalletPayload = { balance?: number; available_balance?: number; available?: number }

type TxRow = {
  id: string
  description?: string
  type: 'credit' | 'debit' | string
  amount: number
  created_at: string
}

function normalizeWallet(payload: unknown): WalletPayload {
  if (!payload || typeof payload !== 'object') return {}
  const p = payload as WalletPayload & { available?: number }
  return { ...p, balance: p.balance ?? p.available_balance ?? p.available }
}

function normalizeTxList(payload: unknown): TxRow[] {
  if (!payload || typeof payload !== 'object') return []
  const o = payload as { transactions?: TxRow[]; items?: TxRow[] }
  return o.transactions ?? o.items ?? []
}

export function CommissionWithdrawPage() {
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const { data: walletRaw } = useQuery({
    queryKey: ['consultant-wallet'],
    queryFn: async () => {
      const { data } = await api.get<unknown>('/consultant/wallet')
      return normalizeWallet(data)
    },
  })

  const balance =
    typeof walletRaw?.balance === 'number'
      ? walletRaw.balance
      : typeof walletRaw?.available_balance === 'number'
        ? walletRaw.available_balance
        : 0

  const { data: transactions = [] } = useQuery({
    queryKey: ['consultant-transactions'],
    queryFn: async () => {
      const { data } = await api.get<unknown>('/consultant/wallet/transactions')
      return normalizeTxList(data)
    },
  })

  const withdrawMutation = useMutation({
    mutationFn: async (body: { amount: number; sheba_number: string }) => {
      const { data } = await api.post('/consultant/wallet/withdraw', body)
      return data
    },
    onSuccess: () => {
      showToast('درخواست تسویه با موفقیت ثبت شد', 'success')
      setWithdrawOpen(false)
      setAmount('')
      void queryClient.invalidateQueries({ queryKey: ['consultant-wallet'] })
      void queryClient.invalidateQueries({ queryKey: ['consultant-transactions'] })
    },
    onError: () => showToast('ثبت درخواست تسویه انجام نشد', 'error'),
  })

  const formatPrice = (price: number) => `${new Intl.NumberFormat('fa-IR').format(price)} ریال`

  return (
    <div className="space-y-6" dir="rtl">
      <h2 className="text-xl font-bold text-gray-900 dark:text-gray-50">کمیسیون و تسویه</h2>

      <div className="rounded-2xl bg-gradient-to-r from-primary to-[#095c42] p-6 text-white shadow-lg">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="mb-1 text-sm text-white/80">موجودی قابل تسویه</p>
            <p className="text-3xl font-bold">{formatPrice(balance)}</p>
          </div>
          <span className="text-5xl opacity-50" aria-hidden>
            💳
          </span>
        </div>
        <Button
          type="button"
          variant="secondary"
          className="mt-4 bg-white text-primary hover:bg-gray-100 dark:text-gray-900"
          onClick={() => setWithdrawOpen(true)}
          disabled={balance <= 0}
        >
          درخواست تسویه
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950">
        <div className="border-b border-gray-100 p-4 dark:border-gray-800">
          <h3 className="font-semibold text-gray-900 dark:text-gray-100">تراکنش‌های اخیر</h3>
        </div>
        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          {transactions.map((tx) => (
            <div key={tx.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="font-medium text-gray-900 dark:text-gray-100">{tx.description ?? 'تراکنش'}</p>
                <p className="text-sm text-gray-500">
                  {new Date(tx.created_at).toLocaleDateString('fa-IR')}
                </p>
              </div>
              <div
                className={cnAmount(tx.type)}
              >{`${tx.type === 'credit' ? '+' : '-'}${formatPrice(tx.amount)}`}</div>
            </div>
          ))}
          {transactions.length === 0 && (
            <p className="p-6 text-center text-gray-500">تراکنشی ثبت نشده است</p>
          )}
        </div>
      </div>

      <Modal open={withdrawOpen} onClose={() => setWithdrawOpen(false)} title="درخواست تسویه">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            const fd = new FormData(e.currentTarget)
            const sheba = String(fd.get('sheba') ?? '').trim()
            const n = Number(amount)
            if (!Number.isFinite(n) || n <= 0) {
              showToast('مبلغ معتبر وارد کنید', 'error')
              return
            }
            if (n > balance) {
              showToast('مبلغ بیشتر از موجودی است', 'error')
              return
            }
            withdrawMutation.mutate({ amount: n, sheba_number: sheba })
          }}
        >
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
              مبلغ (ریال)
            </label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="مبلغ مورد نظر"
              min={1}
              max={balance || undefined}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
              required
            />
            <p className="mt-1 text-sm text-gray-500">حداکثر قابل تسویه: {formatPrice(balance)}</p>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
              شماره شبا
            </label>
            <input
              name="sheba"
              placeholder="IRxxxxxxxxxxxxxxxxxxxxxxxx"
              dir="ltr"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
              required
            />
          </div>
          <Button type="submit" fullWidth loading={withdrawMutation.isPending}>
            ثبت درخواست تسویه
          </Button>
        </form>
      </Modal>
    </div>
  )
}

function cnAmount(type: string) {
  const base = 'shrink-0 font-bold tabular-nums'
  if (type === 'credit') return `${base} text-green-600 dark:text-green-400`
  return `${base} text-red-600 dark:text-red-400`
}
