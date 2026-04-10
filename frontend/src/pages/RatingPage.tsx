// filename: src/pages/RatingPage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import type { ContractItem } from '@/hooks/useContracts'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

type ScoreKey = 'communication' | 'professionalism' | 'expertise' | 'timeliness'

const defaultScores: Record<ScoreKey, number> = {
  communication: 0,
  professionalism: 0,
  expertise: 0,
  timeliness: 0,
}

const labels: Record<ScoreKey, string> = {
  communication: 'ارتباط و پاسخگویی',
  professionalism: 'حرفه‌ای‌گری',
  expertise: 'تخصص در املاک',
  timeliness: 'زمان‌بندی و تحویل',
}

export function RatingPage() {
  const { isAuthenticated } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [scores, setScores] = useState(defaultScores)
  const [comment, setComment] = useState('')
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null)

  const { data: contracts = [], isLoading } = useQuery({
    queryKey: ['contracts-for-rating'],
    queryFn: async () => {
      const { data } = await api.get<{ items: ContractItem[] }>('/contracts')
      return data.items.filter((c) => ['expired', 'active', 'terminated'].includes(c.status))
    },
    enabled: isAuthenticated,
  })

  const ratingMutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      await api.post('/ratings', body)
    },
    onSuccess: () => {
      showToast('امتیاز شما ثبت شد', 'success')
      setSelectedContractId(null)
      setScores({ ...defaultScores })
      setComment('')
      void queryClient.invalidateQueries({ queryKey: ['contracts-for-rating'] })
    },
    onError: (e) => {
      showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا در ثبت') : 'خطا', 'error')
    },
  })

  if (!isAuthenticated) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardTitle className="text-right">امتیازدهی</CardTitle>
        <p className="mt-2 text-right text-sm text-gray-600 dark:text-gray-300">
          برای ثبت امتیاز وارد شوید.
        </p>
        <Link className="mt-4 inline-block text-primary underline dark:text-accent" to="/login">
          ورود
        </Link>
      </Card>
    )
  }

  const overall =
    Object.values(scores).reduce((a, b) => a + b, 0) / (Object.keys(scores).length || 1)

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="text-right">
        <h1 className="text-2xl font-bold">امتیازدهی به مشاوران</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          پس از اتمام یا فعال بودن قرارداد، تجربهٔ خود را ثبت کنید.
        </p>
      </div>

      {isLoading ? (
        <p className="text-center text-gray-500">در حال بارگذاری...</p>
      ) : !selectedContractId ? (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-right">قراردادهای قابل امتیازدهی</h2>
          {contracts.length === 0 ? (
            <Card>
              <p className="text-right text-sm text-gray-600 dark:text-gray-300">
                قرارداد مناسبی برای امتیازدهی یافت نشد.
              </p>
            </Card>
          ) : (
            <ul className="space-y-2">
              {contracts.map((c) => (
                <li key={c.id}>
                  <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-right">
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        قرارداد {c.contract_number}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-300">{c.property_address}</p>
                    </div>
                    <Button type="button" onClick={() => setSelectedContractId(c.id)}>
                      ثبت امتیاز
                    </Button>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <Card>
          <CardTitle className="text-center">امتیازدهی</CardTitle>
          <div className="mt-6 space-y-6">
            {(Object.keys(scores) as ScoreKey[]).map((key) => (
              <StarRow
                key={key}
                label={labels[key]}
                value={scores[key]}
                onChange={(v) => setScores((s) => ({ ...s, [key]: v }))}
              />
            ))}
            <div className="border-t border-gray-200 pt-4 text-right dark:border-gray-800">
              <p className="flex justify-between font-bold text-gray-900 dark:text-gray-100">
                <span>میانگین:</span>
                <span className="text-primary dark:text-accent">
                  {scores.communication && scores.professionalism && scores.expertise && scores.timeliness
                    ? overall.toFixed(1)
                    : '—'}{' '}
                  از ۵
                </span>
              </p>
            </div>
            <label className="block space-y-1 text-right">
              <span className="text-sm font-medium">نظر (اختیاری)</span>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
                placeholder="نظر خود را بنویسید..."
              />
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setSelectedContractId(null)}>
                بازگشت
              </Button>
              <Button
                type="button"
                className="flex-1"
                disabled={Object.values(scores).some((v) => v === 0)}
                loading={ratingMutation.isPending}
                onClick={() =>
                  ratingMutation.mutate({
                    contract_id: selectedContractId,
                    communication_score: scores.communication,
                    professionalism_score: scores.professionalism,
                    expertise_score: scores.expertise,
                    timeliness_score: scores.timeliness,
                    comment: comment.trim() || undefined,
                  })
                }
              >
                ثبت امتیاز
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}

function StarRow({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (n: number) => void
}) {
  return (
    <div className="space-y-2 text-right">
      <span className="text-sm font-medium text-gray-800 dark:text-gray-200">{label}</span>
      <div className="flex justify-end gap-1" dir="ltr">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            className={cn(
              'rounded-lg p-1 text-2xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              star <= value ? 'text-amber-400' : 'text-gray-300 dark:text-gray-600'
            )}
            onClick={() => onChange(star)}
            aria-label={`${star} ستاره از ۵`}
            aria-pressed={star <= value}
          >
            ★
          </button>
        ))}
      </div>
    </div>
  )
}
