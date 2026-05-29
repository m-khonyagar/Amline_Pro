// filename: src/pages/NeedPage.tsx
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'

type Deal = 'buy' | 'lease' | ''

export function NeedPage() {
  const { showToast } = useToast()
  const { isAuthenticated } = useAuth()
  const [step, setStep] = useState<1 | 2>(1)
  const [deal, setDeal] = useState<Deal>('')
  const [budgetMin, setBudgetMin] = useState('')
  const [budgetMax, setBudgetMax] = useState('')
  const [city, setCity] = useState('')
  const [notes, setNotes] = useState('')

  const submitMutation = useMutation({
    mutationFn: async () => {
      const dealLabel = deal === 'buy' ? 'خرید' : 'اجاره'
      const description = [
        `نوع نیاز: ${dealLabel}`,
        budgetMin && `حداقل بودجه: ${Number(budgetMin).toLocaleString('fa-IR')} ریال`,
        budgetMax && `حداکثر بودجه: ${Number(budgetMax).toLocaleString('fa-IR')} ریال`,
        city && `شهر/محله: ${city}`,
        notes && `توضیحات: ${notes}`,
      ]
        .filter(Boolean)
        .join('\n')

      await api.post('/support/tickets', {
        title: `ثبت نیاز ${dealLabel}${city ? ` — ${city}` : ''}`,
        description,
        category: 'need',
        priority: 'medium',
      })
    },
    onSuccess: () => {
      showToast('نیاز شما ثبت شد. مشاوران به‌زودی با شما تماس می‌گیرند.', 'success')
      setStep(1)
      setDeal('')
      setBudgetMin('')
      setBudgetMax('')
      setCity('')
      setNotes('')
    },
    onError: (e) => {
      showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا در ثبت', 'error')
    },
  })

  const tile = (value: Exclude<Deal, ''>, label: string) => (
    <button
      key={value}
      type="button"
      role="checkbox"
      aria-checked={deal === value}
      onClick={() => setDeal(value)}
      className={cn(
        'rounded-2xl border p-4 text-right transition-colors',
        deal === value
          ? 'border-primary bg-primary/5 ring-2 ring-primary/30 dark:border-accent dark:bg-accent/10'
          : 'border-gray-200 hover:border-primary/40 dark:border-gray-800'
      )}
    >
      <span className="font-semibold">{label}</span>
    </button>
  )

  const submit = () => {
    if (!city.trim()) {
      showToast('شهر یا محدوده را وارد کنید', 'error')
      return
    }
    submitMutation.mutate()
  }

  if (!isAuthenticated) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardTitle className="text-right">ثبت نیازمندی</CardTitle>
        <p className="mt-2 text-right text-sm text-gray-600 dark:text-gray-300">برای ثبت نیاز وارد حساب کاربری شوید.</p>
        <Link className="mt-4 inline-block text-primary underline dark:text-accent" to="/login">
          ورود
        </Link>
      </Card>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="text-right">
        <h1 className="text-2xl font-bold">ثبت نیازمندی</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
          نیاز خود را ثبت کنید تا مشاوران املاین پیشنهاد مناسب ارائه دهند
        </p>
      </div>

      {step === 1 && (
        <Card>
          <CardTitle className="text-right">مرحله ۱ — نوع معامله</CardTitle>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {tile('buy', 'خرید')}
            {tile('lease', 'اجاره')}
          </div>
          <div className="mt-6 flex justify-end">
            <Button type="button" disabled={!deal} onClick={() => setStep(2)}>
              ادامه
            </Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardTitle className="text-right">مرحله ۲ — بودجه و موقعیت</CardTitle>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-right">
              <span className="text-sm font-medium">حداقل بودجه (ریال)</span>
              <input
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-right dark:border-gray-700 dark:bg-gray-950"
                inputMode="numeric"
                value={budgetMin}
                onChange={(e) => setBudgetMin(e.target.value)}
              />
            </label>
            <label className="space-y-1 text-right">
              <span className="text-sm font-medium">حداکثر بودجه (ریال)</span>
              <input
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-right dark:border-gray-700 dark:bg-gray-950"
                inputMode="numeric"
                value={budgetMax}
                onChange={(e) => setBudgetMax(e.target.value)}
              />
            </label>
            <label className="space-y-1 text-right md:col-span-2">
              <span className="text-sm font-medium">شهر یا محدوده ترجیحی *</span>
              <input
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-right dark:border-gray-700 dark:bg-gray-950"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </label>
            <label className="space-y-1 text-right md:col-span-2">
              <span className="text-sm font-medium">توضیحات</span>
              <textarea
                className="min-h-[100px] w-full rounded-xl border border-gray-200 px-3 py-2 text-right dark:border-gray-700 dark:bg-gray-950"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
          </div>
          <div className="mt-6 flex flex-wrap justify-between gap-3">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>
              بازگشت
            </Button>
            <Button type="button" onClick={submit} loading={submitMutation.isPending}>
              ثبت نیاز
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}
