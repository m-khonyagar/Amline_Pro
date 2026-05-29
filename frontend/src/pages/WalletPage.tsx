// filename: src/pages/WalletPage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'
import { formatPrice } from '@/lib/utils'

type Tx = {
  id: string
  amount: number
  type: string
  description?: string | null
  created_at: string
}

export function WalletPage() {
  const { isAuthenticated } = useAuth()
  const { showToast } = useToast()
  const qc = useQueryClient()
  const [amount, setAmount] = useState('')

  const { data: balance, isLoading: loadingBalance } = useQuery({
    queryKey: ['wallet-balance'],
    queryFn: async () => {
      const { data } = await api.get<{ balance: number; currency: string }>('/wallet/balance')
      return data
    },
    enabled: isAuthenticated,
  })

  const { data: transactions = [], isLoading: loadingTx } = useQuery({
    queryKey: ['wallet-transactions'],
    queryFn: async () => {
      const { data } = await api.get<{ transactions: Tx[] }>('/wallet/transactions', { params: { limit: 30 } })
      return data.transactions
    },
    enabled: isAuthenticated,
  })

  const depositMutation = useMutation({
    mutationFn: async (amt: number) => {
      await api.post('/wallet/deposit', null, { params: { amount: amt } })
    },
    onSuccess: () => {
      showToast('کیف پول شارژ شد', 'success')
      setAmount('')
      void qc.invalidateQueries({ queryKey: ['wallet-balance'] })
      void qc.invalidateQueries({ queryKey: ['wallet-transactions'] })
    },
    onError: (e) => {
      showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error')
    },
  })

  if (!isAuthenticated) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardTitle className="text-right">کیف پول</CardTitle>
        <p className="mt-2 text-right text-sm text-gray-600 dark:text-gray-300">برای مشاهده کیف پول وارد شوید.</p>
        <Link className="mt-4 inline-block text-primary underline dark:text-accent" to="/login">
          ورود
        </Link>
      </Card>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="text-right">
        <h1 className="text-2xl font-bold">کیف پول</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">مدیریت موجودی و تراکنش‌ها</p>
      </div>

      <Card className="bg-gradient-to-br from-primary/10 to-accent/10 dark:from-primary/20 dark:to-accent/20">
        <p className="text-sm text-gray-600 dark:text-gray-300">موجودی قابل استفاده</p>
        {loadingBalance ? (
          <Spinner className="mt-4" />
        ) : (
          <p className="mt-2 text-3xl font-bold text-primary dark:text-accent">
            {formatPrice(balance?.balance ?? 0)}
          </p>
        )}
      </Card>

      <Card>
        <CardTitle className="text-right text-base">شارژ کیف پول</CardTitle>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-right dark:border-gray-700 dark:bg-gray-950"
            placeholder="مبلغ (ریال)"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
          />
          <Button
            type="button"
            disabled={!amount || Number(amount) <= 0}
            loading={depositMutation.isPending}
            onClick={() => depositMutation.mutate(Number(amount))}
          >
            شارژ
          </Button>
        </div>
        <p className="mt-2 text-xs text-gray-500">شارژ آزمایشی — در محیط production به درگاه پرداخت متصل می‌شود.</p>
      </Card>

      <Card>
        <CardTitle className="text-right text-base">تراکنش‌های اخیر</CardTitle>
        {loadingTx ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : transactions.length === 0 ? (
          <p className="mt-4 text-right text-sm text-gray-500">تراکنشی ثبت نشده است.</p>
        ) : (
          <ul className="mt-4 divide-y divide-gray-100 dark:divide-gray-800">
            {transactions.map((tx) => (
              <li key={tx.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="text-right">
                  <p className="font-medium">{tx.description ?? tx.type}</p>
                  <p className="text-xs text-gray-500">{new Date(tx.created_at).toLocaleDateString('fa-IR')}</p>
                </div>
                <span
                  className={
                    tx.type === 'credit' || tx.amount > 0
                      ? 'font-semibold text-green-600 dark:text-green-400'
                      : 'font-semibold text-red-600 dark:text-red-400'
                  }
                >
                  {tx.amount > 0 ? '+' : ''}
                  {formatPrice(Math.abs(tx.amount))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
