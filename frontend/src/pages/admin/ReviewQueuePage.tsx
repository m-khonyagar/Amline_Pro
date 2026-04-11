// filename: src/pages/admin/ReviewQueuePage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { PaginationBar } from '@/components/admin/PaginationBar'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

type QueueItem = {
  id: string
  item_id: string
  item_type: string
  status: string
  submitted_by: string
  submitted_at: string
  reviewed_by: string | null
}

type ListResponse = {
  items: QueueItem[]
  queue?: QueueItem[]
  total: number
  page: number
  pages: number
}

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950'

const TYPE_LABEL: Record<string, string> = {
  listing: 'آگهی',
  contract: 'قرارداد',
  agency: 'آژانس',
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'در انتظار',
  approved: 'تأیید شده',
  rejected: 'رد شده',
  needs_changes: 'نیاز به اصلاح',
}

export function ReviewQueuePage() {
  const { showToast } = useToast()
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const limit = 20
  const [itemType, setItemType] = useState('')
  const [reviewStatus, setReviewStatus] = useState('pending')

  const [actionRow, setActionRow] = useState<QueueItem | null>(null)
  const [actionKind, setActionKind] = useState<'approve' | 'reject' | 'changes' | null>(null)
  const [notes, setNotes] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [changesJson, setChangesJson] = useState('{\n  "message": ""\n}')

  const onErr = (e: unknown) => {
    showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error')
  }

  const { data, isLoading } = useQuery({
    queryKey: ['admin-review-queue', page, itemType, reviewStatus],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, limit, status: reviewStatus }
      if (itemType) params.item_type = itemType
      const { data: d } = await api.get<ListResponse>('/admin/review/queue', { params })
      return d
    },
  })

  const invalidate = () => void qc.invalidateQueries({ queryKey: ['admin-review-queue'] })

  const approveMut = useMutation({
    mutationFn: async ({ id, notes: n }: { id: string; notes?: string }) => {
      await api.post(`/admin/review/queue/${id}/approve`, { notes: n || undefined })
    },
    onSuccess: () => {
      showToast('تأیید شد', 'success')
      closeModal()
      invalidate()
    },
    onError: onErr,
  })

  const rejectMut = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      await api.post(`/admin/review/queue/${id}/reject`, { reason })
    },
    onSuccess: () => {
      showToast('رد ثبت شد', 'success')
      closeModal()
      invalidate()
    },
    onError: onErr,
  })

  const changesMut = useMutation({
    mutationFn: async ({ id, changes }: { id: string; changes: Record<string, unknown> }) => {
      await api.post(`/admin/review/queue/${id}/request-changes`, { changes })
    },
    onSuccess: () => {
      showToast('درخواست اصلاح ثبت شد', 'success')
      closeModal()
      invalidate()
    },
    onError: onErr,
  })

  function closeModal() {
    setActionRow(null)
    setActionKind(null)
    setNotes('')
    setRejectReason('')
    setChangesJson('{\n  "message": ""\n}')
  }

  const items = data?.items ?? data?.queue ?? []
  const total = data?.total ?? 0
  const pages = data?.pages ?? 1

  const busy = approveMut.isPending || rejectMut.isPending || changesMut.isPending

  return (
    <div className="space-y-4" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-50">صف بررسی</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          تأیید، رد یا درخواست اصلاح برای آیتم‌های ارسالی (آگهی، قرارداد، آژانس)
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950 md:flex-row md:items-end">
        <label className="w-full min-w-[140px] md:w-44">
          <span className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">نوع آیتم</span>
          <select
            className={inputClass}
            value={itemType}
            onChange={(e) => {
              setItemType(e.target.value)
              setPage(1)
            }}
          >
            <option value="">همه</option>
            <option value="listing">آگهی</option>
            <option value="contract">قرارداد</option>
            <option value="agency">آژانس</option>
          </select>
        </label>
        <label className="w-full min-w-[140px] md:w-44">
          <span className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">وضعیت بررسی</span>
          <select
            className={inputClass}
            value={reviewStatus}
            onChange={(e) => {
              setReviewStatus(e.target.value)
              setPage(1)
            }}
          >
            <option value="pending">در انتظار</option>
            <option value="approved">تأیید شده</option>
            <option value="rejected">رد شده</option>
            <option value="needs_changes">نیاز به اصلاح</option>
          </select>
        </label>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-gray-800">
            <table className="min-w-full divide-y divide-gray-200 text-right text-sm dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">نوع</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">شناسه مرجع</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">وضعیت</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">ارسال‌کننده</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">زمان</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {items.map((row) => (
                  <tr key={row.id} className="bg-white dark:bg-gray-950">
                    <td className="px-3 py-2">{TYPE_LABEL[row.item_type] ?? row.item_type}</td>
                    <td className="max-w-[120px] truncate px-3 py-2 font-mono text-xs" title={row.item_id}>
                      {row.item_id}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs',
                          row.status === 'pending' && 'bg-amber-100 text-amber-900 dark:bg-amber-900/30',
                          row.status === 'approved' && 'bg-green-100 text-green-800 dark:bg-green-900/40',
                          row.status === 'rejected' && 'bg-red-100 text-red-800 dark:bg-red-900/40',
                          row.status === 'needs_changes' && 'bg-blue-100 text-blue-800 dark:bg-blue-900/40'
                        )}
                      >
                        {STATUS_LABEL[row.status] ?? row.status}
                      </span>
                    </td>
                    <td className="max-w-[100px] truncate px-3 py-2 font-mono text-xs text-gray-600 dark:text-gray-400" dir="ltr" title={row.submitted_by}>
                      {row.submitted_by ? row.submitted_by.slice(0, 8) + '…' : '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-gray-500">
                      {new Date(row.submitted_at).toLocaleString('fa-IR')}
                    </td>
                    <td className="px-3 py-2">
                      {row.status === 'pending' ? (
                        <div className="flex flex-wrap gap-1 justify-end">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setActionRow(row)
                              setActionKind('approve')
                            }}
                          >
                            تأیید
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            onClick={() => {
                              setActionRow(row)
                              setActionKind('reject')
                            }}
                          >
                            رد
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setActionRow(row)
                              setActionKind('changes')
                            }}
                          >
                            اصلاح
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {items.length === 0 ? (
              <p className="p-6 text-center text-sm text-gray-500">آیتمی در این فیلتر نیست.</p>
            ) : null}
          </div>
          <PaginationBar page={page} pages={pages} total={total} onPageChange={setPage} />
        </>
      )}

      <Modal
        open={!!actionRow && actionKind === 'approve'}
        onClose={closeModal}
        title="تأیید آیتم"
        size="sm"
      >
        <div className="space-y-3 text-right">
          <label className="block space-y-1">
            <span className="text-sm">یادداشت (اختیاری)</span>
            <textarea className={inputClass} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={closeModal}>
              انصراف
            </Button>
            <Button
              type="button"
              loading={busy}
              onClick={() => actionRow && approveMut.mutate({ id: actionRow.id, notes: notes.trim() })}
            >
              تأیید نهایی
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!actionRow && actionKind === 'reject'} onClose={closeModal} title="رد آیتم" size="sm">
        <div className="space-y-3 text-right">
          <label className="block space-y-1">
            <span className="text-sm">دلیل رد</span>
            <textarea
              className={inputClass}
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              required
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={closeModal}>
              انصراف
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={busy}
              disabled={!rejectReason.trim()}
              onClick={() =>
                actionRow && rejectMut.mutate({ id: actionRow.id, reason: rejectReason.trim() })
              }
            >
              ثبت رد
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!actionRow && actionKind === 'changes'} onClose={closeModal} title="درخواست اصلاح" size="md">
        <div className="space-y-3 text-right">
          <p className="text-xs text-gray-500">JSON اصلاحات (کلیدها به‌اختیار شما)</p>
          <textarea
            className={cn(inputClass, 'font-mono text-xs')}
            rows={8}
            value={changesJson}
            onChange={(e) => setChangesJson(e.target.value)}
            dir="ltr"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={closeModal}>
              انصراف
            </Button>
            <Button
              type="button"
              loading={busy}
              onClick={() => {
                if (!actionRow) return
                try {
                  const changes = JSON.parse(changesJson) as Record<string, unknown>
                  changesMut.mutate({ id: actionRow.id, changes })
                } catch {
                  showToast('JSON نامعتبر است', 'error')
                }
              }}
            >
              ارسال
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
