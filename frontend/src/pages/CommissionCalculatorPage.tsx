import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import api from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/hooks/useToast'

type CommissionResult = {
  base_amount: number
  base_commission: number
  discount: number
  final_commission: number
  commission_rate_percent?: number
}

export function CommissionCalculatorPage() {
  const [amount, setAmount] = useState('')
  const [contractType, setContractType] = useState('rent')
  const [discountCode, setDiscountCode] = useState('')
  const [result, setResult] = useState<CommissionResult | null>(null)
  const { showToast } = useToast()

  const calculateMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<CommissionResult>('/commission/calculate', {
        contract_type: contractType,
        amount: Number(amount),
        discount_code: discountCode.trim() || undefined,
      })
      return res.data
    },
    onSuccess: (data) => {
      setResult(data)
    },
    onError: () => {
      showToast('محاسبه انجام نشد. مبلغ را بررسی کنید.', 'error')
      setResult(null)
    },
  })

  const formatPrice = (price: number) => new Intl.NumberFormat('fa-IR').format(price) + ' ریال'

  const handleCalculate = () => {
    const n = Number(amount)
    if (!amount.trim() || Number.isNaN(n) || n < 0) {
      showToast('مبلغ معتبر وارد کنید', 'error')
      return
    }
    calculateMutation.mutate()
  }

  const rateLabel =
    result?.commission_rate_percent != null
      ? `${result.commission_rate_percent}٪`
      : '۰٫۵٪'

  return (
    <div className="mx-auto max-w-md p-4" dir="rtl">
      <h1 className="mb-2 text-center text-2xl font-bold">محاسبه کمیسیون</h1>
      <p className="mb-8 text-center text-gray-500 dark:text-gray-400">
        کمیسیون قرارداد خود را محاسبه کنید
      </p>

      <div className="space-y-4 rounded-lg bg-white p-6 shadow dark:bg-gray-800">
        <div>
          <label className="mb-1 block text-sm font-medium">نوع قرارداد</label>
          <select
            value={contractType}
            onChange={(e) => setContractType(e.target.value)}
            className="w-full rounded border border-gray-300 p-2 dark:border-gray-600 dark:bg-gray-700"
          >
            <option value="rent">قرارداد اجاره</option>
            <option value="sale">قرارداد فروش</option>
            <option value="exchange">قرارداد معاوضه</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">مبلغ کل (ریال)</label>
          <input
            type="number"
            min={0}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="مبلغ را وارد کنید"
            className="w-full rounded border border-gray-300 p-2 dark:border-gray-600 dark:bg-gray-700"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">کد تخفیف (اختیاری)</label>
          <input
            type="text"
            value={discountCode}
            onChange={(e) => setDiscountCode(e.target.value)}
            placeholder="مثلاً AML10"
            className="w-full rounded border border-gray-300 p-2 dark:border-gray-600 dark:bg-gray-700"
            dir="ltr"
          />
        </div>

        <Button
          type="button"
          onClick={handleCalculate}
          disabled={!amount || calculateMutation.isPending}
          fullWidth
        >
          {calculateMutation.isPending ? 'در حال محاسبه...' : 'محاسبه کمیسیون'}
        </Button>

        {result && (
          <div className="mt-6 space-y-2 border-t border-gray-200 pt-4 dark:border-gray-600">
            <div className="flex justify-between">
              <span>مبلغ پایه:</span>
              <span>{formatPrice(result.base_amount)}</span>
            </div>
            <div className="flex justify-between">
              <span>کمیسیون ({rateLabel}):</span>
              <span>{formatPrice(result.base_commission)}</span>
            </div>
            {result.discount > 0 && (
              <div className="flex justify-between text-green-600 dark:text-green-400">
                <span>تخفیف:</span>
                <span>- {formatPrice(result.discount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-gray-200 pt-2 text-lg font-bold dark:border-gray-600">
              <span>کمیسیون نهایی:</span>
              <span className="text-primary dark:text-accent">{formatPrice(result.final_commission)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
