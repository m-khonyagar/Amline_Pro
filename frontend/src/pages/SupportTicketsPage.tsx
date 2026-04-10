// filename: src/pages/SupportTicketsPage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

export type Ticket = {
  id: string
  title: string
  category: string
  priority: 'low' | 'medium' | 'high' | 'urgent'
  status: 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed'
  created_at: string
}

type TicketMessage = {
  id: string
  message: string
  is_staff: boolean
  created_at: string
}

function normalizeTickets(payload: unknown): Ticket[] {
  if (!payload || typeof payload !== 'object') return []
  const o = payload as { tickets?: Ticket[]; items?: Ticket[] }
  return o.tickets ?? o.items ?? []
}

export function SupportTicketsPage() {
  const { isAuthenticated } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null)
  const [createOpen, setCreateOpen] = useState(false)

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['support-tickets'],
    queryFn: async () => {
      const { data } = await api.get<unknown>('/support/tickets')
      return normalizeTickets(data)
    },
    enabled: isAuthenticated,
  })

  const createMutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      await api.post('/support/tickets', body)
    },
    onSuccess: () => {
      showToast('تیکت با موفقیت ایجاد شد', 'success')
      setCreateOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['support-tickets'] })
    },
    onError: (e) => {
      showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا در ایجاد تیکت') : 'خطا', 'error')
    },
  })

  const closeMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/support/tickets/${id}/close`)
    },
    onSuccess: () => {
      showToast('تیکت بسته شد', 'success')
      void queryClient.invalidateQueries({ queryKey: ['support-tickets'] })
    },
    onError: () => showToast('خطا در بستن تیکت', 'error'),
  })

  if (!isAuthenticated) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardTitle className="text-right">پشتیبانی</CardTitle>
        <p className="mt-2 text-right text-sm text-gray-600 dark:text-gray-300">
          برای مشاهده و ثبت تیکت وارد شوید.
        </p>
        <Link className="mt-4 inline-block text-primary underline dark:text-accent" to="/login">
          ورود
        </Link>
      </Card>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-3 text-right sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">پشتیبانی</h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">تیکت‌های شما با تیم پشتیبانی املاین</p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)}>
          تیکت جدید
        </Button>
      </div>

      {isLoading ? (
        <p className="text-center text-gray-500">در حال بارگذاری...</p>
      ) : tickets.length === 0 ? (
        <Card>
          <p className="text-right text-sm text-gray-600 dark:text-gray-300">هنوز تیکتی ثبت نکرده‌اید.</p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {tickets.map((ticket) => (
            <li key={ticket.id}>
              <button
                type="button"
                className="w-full rounded-2xl border border-gray-200 bg-white p-4 text-right shadow-sm transition hover:shadow-md dark:border-gray-800 dark:bg-gray-900/60"
                onClick={() => setSelectedTicket(ticket)}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-gray-900 dark:text-gray-100">{ticket.title}</h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs font-medium',
                          priorityClass(ticket.priority)
                        )}
                      >
                        {priorityLabel(ticket.priority)}
                      </span>
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700 dark:bg-gray-800 dark:text-gray-200">
                        {statusText(ticket.status)}
                      </span>
                      <span className="text-xs text-gray-500">
                        {new Date(ticket.created_at).toLocaleDateString('fa-IR')}
                      </span>
                    </div>
                  </div>
                  {ticket.status !== 'closed' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        closeMutation.mutate(ticket.id)
                      }}
                    >
                      بستن تیکت
                    </Button>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="تیکت جدید" size="md">
        <form
          className="space-y-4 text-right"
          onSubmit={(e) => {
            e.preventDefault()
            const fd = new FormData(e.currentTarget)
            createMutation.mutate({
              title: fd.get('title'),
              description: fd.get('description'),
              category: fd.get('category'),
              priority: fd.get('priority'),
            })
          }}
        >
          <label className="block space-y-1">
            <span className="text-sm font-medium">عنوان</span>
            <input
              name="title"
              required
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium">توضیحات</span>
            <textarea
              name="description"
              required
              rows={4}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium">دسته</span>
            <select
              name="category"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
            >
              <option value="technical">مشکل فنی</option>
              <option value="billing">مشکل مالی</option>
              <option value="contract">مشکل قرارداد</option>
              <option value="general">سایر</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium">اولویت</span>
            <select
              name="priority"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
            >
              <option value="low">کم</option>
              <option value="medium">متوسط</option>
              <option value="high">بالا</option>
              <option value="urgent">فوری</option>
            </select>
          </label>
          <Button type="submit" className="w-full" loading={createMutation.isPending}>
            ارسال تیکت
          </Button>
        </form>
      </Modal>

      <Modal
        open={!!selectedTicket}
        onClose={() => setSelectedTicket(null)}
        title={selectedTicket?.title ?? ''}
        size="lg"
      >
        {selectedTicket ? (
          <TicketDetail ticketId={selectedTicket.id} onClose={() => setSelectedTicket(null)} />
        ) : null}
      </Modal>
    </div>
  )
}

function priorityClass(p: Ticket['priority']) {
  switch (p) {
    case 'urgent':
      return 'text-red-700 bg-red-50 dark:bg-red-950/40 dark:text-red-200'
    case 'high':
      return 'text-orange-700 bg-orange-50 dark:bg-orange-950/30 dark:text-orange-200'
    case 'medium':
      return 'text-amber-800 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-100'
    default:
      return 'text-green-700 bg-green-50 dark:bg-green-950/30 dark:text-green-200'
  }
}

function priorityLabel(p: Ticket['priority']) {
  switch (p) {
    case 'urgent':
      return 'فوری'
    case 'high':
      return 'بالا'
    case 'medium':
      return 'متوسط'
    default:
      return 'پایین'
  }
}

function statusText(status: string) {
  const map: Record<string, string> = {
    open: 'باز',
    in_progress: 'در حال بررسی',
    waiting_customer: 'در انتظار پاسخ شما',
    resolved: 'حل شده',
    closed: 'بسته شده',
  }
  return map[status] ?? status
}

function TicketDetail({ ticketId, onClose }: { ticketId: string; onClose: () => void }) {
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['support-ticket', ticketId],
    queryFn: async () => {
      const { data: d } = await api.get<{ messages?: TicketMessage[]; ticket?: Ticket }>(
        `/support/tickets/${ticketId}`
      )
      return d
    },
  })

  const messages = data?.messages ?? []

  const sendMutation = useMutation({
    mutationFn: async (message: string) => {
      await api.post(`/support/tickets/${ticketId}/messages`, { message })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['support-ticket', ticketId] })
      void queryClient.invalidateQueries({ queryKey: ['support-tickets'] })
    },
    onError: () => showToast('ارسال پیام ناموفق بود', 'error'),
  })

  return (
    <div className="space-y-4 text-right">
      {isLoading ? (
        <p className="text-sm text-gray-500">در حال بارگذاری گفتگو...</p>
      ) : (
        <div className="max-h-96 space-y-3 overflow-y-auto rounded-xl border border-gray-100 p-2 dark:border-gray-800">
          {messages.length === 0 ? (
            <p className="text-center text-sm text-gray-500">پیامی ثبت نشده است.</p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'rounded-xl p-3 text-sm',
                  msg.is_staff
                    ? 'bg-primary/10 dark:bg-accent/10'
                    : 'bg-gray-100 dark:bg-gray-800'
                )}
              >
                <div className="mb-1 flex justify-between text-xs text-gray-500">
                  <span>{msg.is_staff ? 'پشتیبانی' : 'شما'}</span>
                  <span dir="ltr">{new Date(msg.created_at).toLocaleString('fa-IR')}</span>
                </div>
                <p className="whitespace-pre-wrap text-gray-900 dark:text-gray-100">{msg.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault()
          const fd = new FormData(e.currentTarget)
          const message = String(fd.get('message') ?? '').trim()
          if (!message) return
          sendMutation.mutate(message)
          e.currentTarget.reset()
        }}
      >
        <input
          name="message"
          required
          placeholder="پیام خود را بنویسید..."
          className="min-h-[2.5rem] flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
        />
        <Button type="submit" loading={sendMutation.isPending} disabled={sendMutation.isPending}>
          ارسال
        </Button>
      </form>
      <Button type="button" variant="outline" className="w-full" onClick={onClose}>
        بستن
      </Button>
    </div>
  )
}
