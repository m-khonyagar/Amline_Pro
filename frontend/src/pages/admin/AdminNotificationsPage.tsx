// filename: src/pages/admin/AdminNotificationsPage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'

type Notification = {
  id: string
  title: string
  body: string
  type: string
  created_at: string
}

export function AdminNotificationsPage() {
  const { showToast } = useToast()
  const qc = useQueryClient()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [targetRole, setTargetRole] = useState('all')

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: async () => {
      const { data } = await api.get<{ notifications: Notification[] }>('/admin/notifications')
      return data.notifications ?? []
    },
  })

  const broadcastMutation = useMutation({
    mutationFn: async () => {
      await api.post('/admin/notifications/broadcast', {
        title: title.trim(),
        body: body.trim(),
        target: targetRole === 'all' ? 'all' : `role:${targetRole}`,
      })
    },
    onSuccess: () => {
      showToast('اعلان ارسال شد', 'success')
      setTitle('')
      setBody('')
      void qc.invalidateQueries({ queryKey: ['admin-notifications'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold">اعلان‌ها</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">ارسال اعلان سراسری به کاربران</p>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
        <h2 className="font-semibold">ارسال اعلان جدید</h2>
        <div className="mt-3 space-y-3">
          <input
            placeholder="عنوان"
            className="w-full rounded-xl border px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            placeholder="متن اعلان"
            rows={3}
            className="w-full rounded-xl border px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <select
            className="w-full rounded-xl border px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
          >
            <option value="all">همه کاربران</option>
            <option value="user">کاربران</option>
            <option value="agent">مشاوران</option>
          </select>
          <Button
            type="button"
            disabled={!title.trim() || !body.trim()}
            loading={broadcastMutation.isPending}
            onClick={() => broadcastMutation.mutate()}
          >
            ارسال
          </Button>
        </div>
      </div>

      <div>
        <h2 className="font-semibold">اعلان‌های اخیر</h2>
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : notifications.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">اعلانی ثبت نشده است.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {notifications.map((n) => (
              <li key={n.id} className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
                <p className="font-medium">{n.title}</p>
                <p className="text-sm text-gray-600 dark:text-gray-300">{n.body}</p>
                <p className="mt-1 text-xs text-gray-400">{new Date(n.created_at).toLocaleString('fa-IR')}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
