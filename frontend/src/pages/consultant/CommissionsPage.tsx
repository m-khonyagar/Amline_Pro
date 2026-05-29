// filename: src/pages/consultant/CommissionsPage.tsx
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import api from '@/lib/api'
import { formatPrice } from '@/lib/utils'

type Tx = {
  id: string
  amount: number
  type: string
  description?: string | null
  created_at: string
}

export function CommissionsPage() {
  const { data: wallet, isLoading: loadingWallet } = useQuery({
    queryKey: ['consultant-wallet'],
    queryFn: async () => {
      const { data } = await api.get<{ balance: number; available: number; pending_withdraw: number }>(
        '/consultant/wallet'
      )
      return data
    },
  })

  const { data: transactions = [], isLoading: loadingTx } = useQuery({
    queryKey: ['consultant-wallet-tx'],
    queryFn: async () => {
      const { data } = await api.get<{ transactions: Tx[] }>('/consultant/wallet/transactions')
      return data.transactions
    },
  })

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">گزارش کمیسیون</h2>
          <p className="text-sm text-gray-500">موجودی و تراکنش‌های مالی</p>
        </div>
        <Link to="/advisor/withdraw">
          <Button type="button" size="sm">
            درخواست تسویه
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-gray-500">موجودی</p>
          {loadingWallet ? (
            <Spinner className="mt-2" />
          ) : (
            <p className="mt-2 text-xl font-bold text-primary dark:text-accent">
              {formatPrice(wallet?.balance ?? 0)}
            </p>
          )}
        </Card>
        <Card>
          <p className="text-sm text-gray-500">قابل برداشت</p>
          <p className="mt-2 text-xl font-bold">{formatPrice(wallet?.available ?? 0)}</p>
        </Card>
        <Card>
          <p className="text-sm text-gray-500">در انتظار تسویه</p>
          <p className="mt-2 text-xl font-bold">{formatPrice(wallet?.pending_withdraw ?? 0)}</p>
        </Card>
      </div>

      <Card>
        <CardTitle className="text-base">تراکنش‌ها</CardTitle>
        {loadingTx ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : transactions.length === 0 ? (
          <p className="mt-4 text-sm text-gray-500">تراکنشی ثبت نشده است.</p>
        ) : (
          <ul className="mt-4 divide-y divide-gray-100 dark:divide-gray-800">
            {transactions.map((tx) => (
              <li key={tx.id} className="flex items-center justify-between py-3 text-sm">
                <div className="text-right">
                  <p className="font-medium">{tx.description ?? tx.type}</p>
                  <p className="text-xs text-gray-500">{new Date(tx.created_at).toLocaleDateString('fa-IR')}</p>
                </div>
                <span className="font-semibold">{formatPrice(tx.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
