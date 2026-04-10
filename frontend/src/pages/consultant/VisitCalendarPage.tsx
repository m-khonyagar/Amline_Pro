// filename: src/pages/consultant/VisitCalendarPage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'

export type VisitStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled'

export interface Visit {
  id: string
  property_address: string
  client_name: string
  client_mobile: string
  scheduled_at: string
  status: VisitStatus
  notes?: string
}

function toLocalYMD(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function normalizeVisits(payload: unknown): Visit[] {
  if (!payload || typeof payload !== 'object') return []
  const o = payload as { visits?: Visit[]; items?: Visit[] }
  return o.visits ?? o.items ?? []
}

type PropertyOption = { id: string; address?: string }

function normalizeProperties(payload: unknown): PropertyOption[] {
  if (Array.isArray(payload)) return payload as PropertyOption[]
  if (!payload || typeof payload !== 'object') return []
  const o = payload as { properties?: PropertyOption[]; items?: PropertyOption[] }
  return o.properties ?? o.items ?? []
}

export function VisitCalendarPage() {
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [selectedVisit, setSelectedVisit] = useState<Visit | null>(null)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const dateKey = toLocalYMD(selectedDate)

  const { data: visits = [], isLoading } = useQuery({
    queryKey: ['consultant-visits', dateKey],
    queryFn: async () => {
      const { data } = await api.get<unknown>('/consultant/visits', {
        params: { date: dateKey },
      })
      return normalizeVisits(data)
    },
  })

  const { data: propertyOptions = [] } = useQuery({
    queryKey: ['consultant-properties-for-visits'],
    queryFn: async () => {
      try {
        const { data } = await api.get<unknown>('/consultant/properties')
        return normalizeProperties(data)
      } catch {
        return [] as PropertyOption[]
      }
    },
  })

  const scheduleMutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const { data } = await api.post('/consultant/visits', body)
      return data
    },
    onSuccess: () => {
      showToast('بازدید با موفقیت ثبت شد', 'success')
      setScheduleOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['consultant-visits', dateKey] })
    },
    onError: () => showToast('ثبت بازدید انجام نشد', 'error'),
  })

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: VisitStatus }) => {
      await api.patch(`/consultant/visits/${id}/status`, { status })
    },
    onSuccess: () => {
      showToast('وضعیت بازدید به‌روزرسانی شد', 'success')
      void queryClient.invalidateQueries({ queryKey: ['consultant-visits', dateKey] })
      setSelectedVisit(null)
    },
    onError: () => showToast('به‌روزرسانی وضعیت انجام نشد', 'error'),
  })

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200',
      confirmed: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200',
      completed: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200',
      cancelled: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
    }
    const texts: Record<string, string> = {
      pending: 'در انتظار تأیید',
      confirmed: 'تأیید شده',
      completed: 'انجام شده',
      cancelled: 'لغو شده',
    }
    return { className: styles[status] ?? styles.pending, text: texts[status] ?? status }
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-50">تقویم بازدیدها</h2>
        <Button type="button" onClick={() => setScheduleOpen(true)}>
          ثبت بازدید جدید
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
          <label className="mb-2 block text-sm text-gray-600 dark:text-gray-400">تاریخ</label>
          <input
            type="date"
            value={dateKey}
            onChange={(e) => setSelectedDate(new Date(e.target.value + 'T12:00:00'))}
            className="mb-4 w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
          />
          <p className="text-sm text-gray-500">تعداد بازدیدها: {isLoading ? '…' : visits.length}</p>
        </div>

        <div className="space-y-3 lg:col-span-2">
          {visits.map((visit) => {
            const badge = getStatusBadge(visit.status)
            return (
              <button
                key={visit.id}
                type="button"
                className="w-full rounded-2xl border border-gray-200 bg-white p-4 text-right shadow-sm transition hover:shadow-md dark:border-gray-800 dark:bg-gray-950"
                onClick={() => setSelectedVisit(visit)}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <span aria-hidden className="text-gray-500">
                        📍
                      </span>
                      <span className="font-medium text-gray-900 dark:text-gray-100">
                        {visit.property_address}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                      <span aria-hidden>
                        👤
                      </span>
                      <span>{visit.client_name}</span>
                      <span className="text-gray-400">|</span>
                      <span dir="ltr">{visit.client_mobile}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                      <span aria-hidden>
                        🕐
                      </span>
                      <span>{new Date(visit.scheduled_at).toLocaleString('fa-IR')}</span>
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-1 text-xs ${badge.className}`}>
                    {badge.text}
                  </span>
                </div>
              </button>
            )
          })}

          {!isLoading && visits.length === 0 && (
            <div className="rounded-2xl border border-dashed border-gray-300 py-12 text-center text-gray-500 dark:border-gray-700">
              هیچ بازدیدی برای این تاریخ ثبت نشده است
            </div>
          )}
        </div>
      </div>

      <Modal open={scheduleOpen} onClose={() => setScheduleOpen(false)} title="ثبت بازدید جدید">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            const fd = new FormData(e.currentTarget)
            const property_id = String(fd.get('property_id') ?? '').trim()
            if (!property_id) {
              showToast('ملک را انتخاب یا شناسه را وارد کنید', 'error')
              return
            }
            const selected = propertyOptions.find((p) => p.id === property_id)
            const property_address =
              selected?.address?.trim() ||
              (property_id ? `آدرس ثبت‌شده (${property_id.slice(0, 8)}…)` : '')
            const body: Record<string, unknown> = {
              property_address,
              client_name: String(fd.get('client_name') ?? ''),
              client_mobile: String(fd.get('client_mobile') ?? ''),
              scheduled_at: fd.get('scheduled_at'),
              notes: fd.get('notes') || undefined,
            }
            if (propertyOptions.length > 0 && selected) {
              body.property_id = property_id
            }
            scheduleMutation.mutate(body)
          }}
        >
          {propertyOptions.length > 0 ? (
            <select
              name="property_id"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
              required
              defaultValue=""
            >
              <option value="" disabled>
                انتخاب ملک
              </option>
              {propertyOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.address ?? p.id}
                </option>
              ))}
            </select>
          ) : (
            <label className="block space-y-1">
              <span className="text-sm text-gray-600 dark:text-gray-400">شناسه ملک</span>
              <input
                name="property_id"
                placeholder="شناسه ملک (UUID)"
                className="w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
                required
              />
            </label>
          )}
          <input
            name="client_name"
            placeholder="نام مشتری"
            className="w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
            required
          />
          <input
            name="client_mobile"
            placeholder="شماره موبایل"
            dir="ltr"
            className="w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
            required
          />
          <input
            name="scheduled_at"
            type="datetime-local"
            className="w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
            required
          />
          <textarea
            name="notes"
            placeholder="توضیحات (اختیاری)"
            rows={3}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
          />
          <Button type="submit" fullWidth loading={scheduleMutation.isPending}>
            ثبت بازدید
          </Button>
        </form>
      </Modal>

      <Modal open={!!selectedVisit} onClose={() => setSelectedVisit(null)} title="جزئیات بازدید">
        {selectedVisit && (
          <div className="space-y-4">
            <div className="space-y-2 text-sm">
              <p>
                <strong>آدرس:</strong> {selectedVisit.property_address}
              </p>
              <p>
                <strong>مشتری:</strong> {selectedVisit.client_name}
              </p>
              <p dir="ltr">
                <strong>موبایل:</strong> {selectedVisit.client_mobile}
              </p>
              <p>
                <strong>زمان:</strong> {new Date(selectedVisit.scheduled_at).toLocaleString('fa-IR')}
              </p>
              {selectedVisit.notes ? (
                <p>
                  <strong>توضیحات:</strong> {selectedVisit.notes}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
              {selectedVisit.status === 'pending' && (
                <Button
                  type="button"
                  loading={updateStatusMutation.isPending}
                  onClick={() =>
                    updateStatusMutation.mutate({ id: selectedVisit.id, status: 'confirmed' })
                  }
                >
                  تأیید بازدید
                </Button>
              )}
              {selectedVisit.status === 'confirmed' && (
                <Button
                  type="button"
                  loading={updateStatusMutation.isPending}
                  onClick={() =>
                    updateStatusMutation.mutate({ id: selectedVisit.id, status: 'completed' })
                  }
                >
                  ثبت انجام بازدید
                </Button>
              )}
              {(selectedVisit.status === 'pending' || selectedVisit.status === 'confirmed') && (
                <Button
                  type="button"
                  variant="danger"
                  loading={updateStatusMutation.isPending}
                  onClick={() =>
                    updateStatusMutation.mutate({ id: selectedVisit.id, status: 'cancelled' })
                  }
                >
                  لغو بازدید
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
