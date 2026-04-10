// filename: src/pages/AgentProfilePage.tsx
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

type AgentPayload = {
  id?: string
  full_name?: string
  trust_score?: number
  successful_contracts?: number
}

type ReviewRow = {
  id: string
  reviewer_name?: string
  overall_score?: number
  communication_score?: number
  professionalism_score?: number
  expertise_score?: number
  timeliness_score?: number
  comment?: string
  created_at: string
  contract_type?: string
}

function normalizeAgent(data: unknown): AgentPayload {
  if (!data || typeof data !== 'object') return {}
  return data as AgentPayload
}

function normalizeReviews(data: unknown): { reviews: ReviewRow[]; total: number } {
  if (!data || typeof data !== 'object') return { reviews: [], total: 0 }
  const o = data as { reviews?: ReviewRow[]; items?: ReviewRow[]; total?: number }
  const reviews = o.reviews ?? o.items ?? []
  const total = typeof o.total === 'number' ? o.total : reviews.length
  return { reviews, total }
}

function renderStars(score: number) {
  const s = Math.min(5, Math.max(0, Math.round(score)))
  return (
    <div className="flex justify-end gap-0.5" dir="ltr" aria-hidden>
      {[1, 2, 3, 4, 5].map((star) => (
        <span
          key={star}
          className={cn('text-xl', star <= s ? 'text-amber-400' : 'text-gray-300 dark:text-gray-600')}
        >
          ★
        </span>
      ))}
    </div>
  )
}

export function AgentProfilePage() {
  const { id: agentId = '' } = useParams<{ id: string }>()

  const { data: agent, isLoading: loadingAgent } = useQuery({
    queryKey: ['agent', agentId],
    queryFn: async () => {
      const { data } = await api.get<unknown>(`/users/${agentId}`)
      return normalizeAgent(data)
    },
    enabled: !!agentId,
  })

  const { data: reviewData, isLoading: loadingReviews } = useQuery({
    queryKey: ['agent-reviews', agentId],
    queryFn: async () => {
      const { data } = await api.get<unknown>(`/ratings/agent/${agentId}`)
      return normalizeReviews(data)
    },
    enabled: !!agentId,
  })

  const reviews = reviewData?.reviews ?? []
  const totalReviews = reviewData?.total ?? 0
  const trust = agent?.trust_score ?? 0
  const starFromTrust = trust > 0 ? Math.min(5, Math.round(trust / 20)) : 0

  if (!agentId) {
    return (
      <Card className="text-right">
        <p className="text-sm text-gray-600 dark:text-gray-300">شناسه مشاور نامعتبر است.</p>
        <Link to="/" className="mt-2 inline-block text-primary underline dark:text-accent">
          بازگشت به خانه
        </Link>
      </Card>
    )
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div className="text-right">
        <Link to="/contracts" className="text-sm font-medium text-primary underline dark:text-accent">
          ← بازگشت به قراردادها
        </Link>
      </div>

      {loadingAgent ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-primary/15 text-3xl font-bold text-primary dark:bg-accent/20 dark:text-accent">
              {agent?.full_name?.charAt(0) || 'م'}
            </div>
            <div className="min-w-0 flex-1 text-right">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-50">{agent?.full_name ?? 'مشاور'}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {renderStars(starFromTrust)}
                <span className="text-sm text-gray-500">({totalReviews} نظر)</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-sm text-gray-600 dark:text-gray-400">
                <span>✅ {agent?.successful_contracts ?? 0} قرارداد موفق</span>
                <span>⭐ امتیاز: {trust} از ۱۰۰</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <h2 className="text-xl font-bold text-gray-900 dark:text-gray-50">نظرات کاربران</h2>

      {loadingReviews ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : reviews.length === 0 ? (
        <Card>
          <p className="text-right text-sm text-gray-600 dark:text-gray-300">هنوز نظری ثبت نشده است.</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => {
            const overall =
              review.overall_score ??
              (review.communication_score != null &&
              review.professionalism_score != null &&
              review.expertise_score != null &&
              review.timeliness_score != null
                ? Math.round(
                    (review.communication_score +
                      review.professionalism_score +
                      review.expertise_score +
                      review.timeliness_score) /
                      4
                  )
                : 0)
            const contractLabel =
              review.contract_type === 'rent'
                ? 'قرارداد اجاره'
                : review.contract_type === 'sale'
                  ? 'قرارداد فروش'
                  : 'سایر'
            return (
              <div
                key={review.id}
                className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-950"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 text-right">
                    <span className="font-medium text-gray-900 dark:text-gray-100">
                      {review.reviewer_name ?? 'کاربر'}
                    </span>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      {renderStars(overall)}
                      <span className="text-sm text-gray-500">
                        {new Date(review.created_at).toLocaleDateString('fa-IR')}
                      </span>
                    </div>
                  </div>
                  <div className="text-sm text-gray-500">{contractLabel}</div>
                </div>
                {review.comment ? (
                  <p className="mt-3 text-right text-gray-600 dark:text-gray-300">{review.comment}</p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-4 text-xs text-gray-500 dark:text-gray-400">
                  <span>ارتباط: {review.communication_score ?? '—'}/۵</span>
                  <span>حرفه‌ای‌گری: {review.professionalism_score ?? '—'}/۵</span>
                  <span>تخصص: {review.expertise_score ?? '—'}/۵</span>
                  {review.timeliness_score != null ? (
                    <span>زمان‌بندی: {review.timeliness_score}/۵</span>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
