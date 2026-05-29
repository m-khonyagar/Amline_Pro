// filename: src/pages/admin/AdminSupportPage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

type Ticket = {
  id: string
  title: string
  user_id: string
  category: string
  priority: string
  status: string
  created_at: string
}

export function AdminSupportPage() {
  const { showToast } = useToast()
  const qc = useQueryClient()
  const [replyTicket, setReplyTicket] = useState<Ticket | null>(null)

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['admin-support-tickets'],
    queryFn: async () => {
      const { data } = await api.get<{ tickets: Ticket[] }>('/support/admin/tickets')
      return data.tickets
    },
  })

  const resolveMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/support/admin/tickets/${id}/resolve`)
    },
    onSuccess: () => {
      showToast('تیکت حل شد', 'success')
      void qc.invalidateQueries({ queryKey: ['admin-support-tickets'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold">پشتیبانی</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">مدیریت تیکت‌های کاربران و نیازمندی‌ها</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : tickets.length === 0 ? (
        <p className="text-sm text-gray-500">تیکتی وجود ندارد.</p>
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => (
            <div
              key={t.id}
              className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800 dark:bg-gray-950"
            >
              <div>
                <p className="font-semibold">{t.title}</p>
                <p className="text-xs text-gray-500">
                  {t.category} · {t.priority} · {t.status}
                </p>
                <p className="text-xs text-gray-400">{new Date(t.created_at).toLocaleString('fa-IR')}</p>
              </div>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => setReplyTicket(t)}>
                  پاسخ
                </Button>
                {t.status !== 'resolved' && (
                  <Button type="button" size="sm" onClick={() => resolveMutation.mutate(t.id)}>
                    حل شد
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!replyTicket} onClose={() => setReplyTicket(null)} title="پاسخ به تیکت">
        {replyTicket ? (
          <ReplyForm
            ticketId={replyTicket.id}
            onSuccess={() => {
              setReplyTicket(null)
              void qc.invalidateQueries({ queryKey: ['admin-support-tickets'] })
            }}
          />
        ) : null}
      </Modal>
    </div>
  )
}

function ReplyForm({ ticketId, onSuccess }: { ticketId: string; onSuccess: () => void }) {
  const { showToast } = useToast()
  const [message, setMessage] = useState('')

  const mutation = useMutation({
    mutationFn: async () => {
      await api.post(`/support/admin/tickets/${ticketId}/reply`, { message })
    },
    onSuccess: () => {
      showToast('پاسخ ارسال شد', 'success')
      onSuccess()
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  return (
    <div className="space-y-3 text-right">
      <textarea
        className={cn('min-h-[120px] w-full rounded-xl border px-3 py-2 dark:border-gray-700 dark:bg-gray-950')}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="متن پاسخ..."
      />
      <Button type="button" disabled={!message.trim()} loading={mutation.isPending} onClick={() => mutation.mutate()}>
        ارسال
      </Button>
    </div>
  )
}
