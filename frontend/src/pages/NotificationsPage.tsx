// filename: src/pages/NotificationsPage.tsx
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useAuth } from '@/hooks/useAuth'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

type Notification = {
  id: string
  title: string
  body: string
  is_read: boolean
  created_at: string
  type?: string
}

export function NotificationsPage() {
  const { isAuthenticated } = useAuth()
  const qc = useQueryClient()

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data } = await api.get<{ notifications: Notification[] }>('/ratings/notifications')
      return data.notifications
    },
    enabled: isAuthenticated,
  })

  const markAllMutation = useMutation({
    mutationFn: async () => {
      await api.post('/ratings/notifications/read-all')
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/ratings/notifications/${id}/read`)
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  })

  if (!isAuthenticated) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardTitle className="text-right">اعلان‌ها</CardTitle>
        <p className="mt-2 text-right text-sm text-gray-600 dark:text-gray-300">برای مشاهده اعلان‌ها وارد شوید.</p>
        <Link className="mt-4 inline-block text-primary underline dark:text-accent" to="/login">
          ورود
        </Link>
      </Card>
    )
  }

  const unread = notifications.filter((n) => !n.is_read).length

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 text-right">
        <div>
          <h1 className="text-2xl font-bold">اعلان‌ها</h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
            {unread > 0 ? `${unread.toLocaleString('fa-IR')} اعلان خوانده‌نشده` : 'همه اعلان‌ها خوانده شده'}
          </p>
        </div>
        {unread > 0 ? (
          <Button type="button" variant="outline" size="sm" loading={markAllMutation.isPending} onClick={() => markAllMutation.mutate()}>
            علامت‌گذاری همه
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : notifications.length === 0 ? (
        <Card>
          <p className="text-right text-sm text-gray-500">اعلانی وجود ندارد.</p>
        </Card>
      ) : (
        <ul className="space-y-2">
          {notifications.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                className={cn(
                  'w-full rounded-2xl border p-4 text-right transition-colors',
                  n.is_read
                    ? 'border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950'
                    : 'border-primary/30 bg-primary/5 dark:border-accent/30 dark:bg-accent/5'
                )}
                onClick={() => !n.is_read && markReadMutation.mutate(n.id)}
              >
                <p className="font-semibold text-gray-900 dark:text-gray-100">{n.title}</p>
                <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{n.body}</p>
                <p className="mt-2 text-xs text-gray-400">
                  {new Date(n.created_at).toLocaleString('fa-IR')}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
