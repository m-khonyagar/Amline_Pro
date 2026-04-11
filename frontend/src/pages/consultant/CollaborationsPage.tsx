import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ShareIcon, CheckCircleIcon } from '@heroicons/react/24/outline'
import api from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/hooks/useToast'
import { useAuth } from '@/hooks/useAuth'

type Listing = { id: string; title?: string; address?: string }

type CollabRow = {
  id: string
  owner_agent_id: string
  collaborator_agent_id: string
  type?: string
  item_id: string
  status: string
  owner_share?: number
  collaborator_share?: number
}

type SharedItem = {
  collaboration_id: string
  item_id: string
  type?: string
  owner_agent_id: string
  my_share?: number
  owner_share?: number
}

export function CollaborationsPage() {
  const [selectedItem, setSelectedItem] = useState<{ id: string; type: 'listing' | 'requirement' } | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  const { showToast } = useToast()
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const { data: myListings } = useQuery({
    queryKey: ['agent-listings'],
    queryFn: async () => {
      const res = await api.get<{ listings: Listing[] }>('/agent/listings')
      return res.data.listings
    },
  })

  const { data: sharedPayload, refetch: refetchShared } = useQuery({
    queryKey: ['agent-shared-with-me'],
    queryFn: async () => {
      const res = await api.get<{ shared_items: SharedItem[] }>('/agent/collaborations/shared-with-me')
      return res.data.shared_items
    },
  })

  const { data: allCollabs } = useQuery({
    queryKey: ['agent-collaborations'],
    queryFn: async () => {
      const res = await api.get<{ collaborations: CollabRow[] }>('/agent/collaborations')
      return res.data.collaborations
    },
  })

  const pendingForMe =
    allCollabs?.filter(
      (c) =>
        c.status === 'pending' && user?.id && c.collaborator_agent_id === user.id
    ) ?? []

  const shareMutation = useMutation({
    mutationFn: async (payload: {
      collaborator_id: string
      collaboration_type: 'listing' | 'requirement'
      item_id: string
      owner_share: number
      can_edit: boolean
      can_see_client: boolean
    }) => {
      const res = await api.post('/agent/collaborations', payload)
      return res.data
    },
    onSuccess: () => {
      showToast('درخواست همکاری ارسال شد', 'success')
      setShareOpen(false)
      setSelectedItem(null)
      void queryClient.invalidateQueries({ queryKey: ['agent-collaborations'] })
    },
    onError: () => showToast('ارسال درخواست ناموفق بود (شناسه مشاور UUID باشد)', 'error'),
  })

  const acceptMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/agent/collaborations/${id}/accept`)
    },
    onSuccess: () => {
      showToast('همکاری آغاز شد', 'success')
      void refetchShared()
      void queryClient.invalidateQueries({ queryKey: ['agent-collaborations'] })
    },
    onError: () => showToast('پذیرش انجام نشد', 'error'),
  })

  return (
    <div className="mx-auto max-w-4xl p-4" dir="rtl">
      <h1 className="mb-6 text-2xl font-bold">همکاری با مشاوران</h1>

      <div className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">آگهی‌های من</h2>
        <div className="space-y-2">
          {myListings?.length ? (
            myListings.map((listing) => (
              <div
                key={listing.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white p-3 shadow dark:border-gray-700 dark:bg-gray-900"
              >
                <div>
                  <p className="font-medium">{listing.title || listing.id}</p>
                  {listing.address ? <p className="text-sm text-gray-500">{listing.address}</p> : null}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedItem({ id: listing.id, type: 'listing' })
                    setShareOpen(true)
                  }}
                >
                  <span className="inline-flex items-center gap-1">
                    <ShareIcon className="h-4 w-4" />
                    اشتراک با مشاور
                  </span>
                </Button>
              </div>
            ))
          ) : (
            <p className="text-sm text-gray-500">هنوز آگهی ثبت نشده است.</p>
          )}
        </div>
      </div>

      {pendingForMe.length > 0 && (
        <div className="mb-8">
          <h2 className="mb-3 text-lg font-semibold">درخواست‌های در انتظار تأیید شما</h2>
          <div className="space-y-2">
            {pendingForMe.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 dark:border-amber-800 dark:bg-amber-950/40"
              >
                <div>
                  <p className="font-medium">آیتم {c.item_id}</p>
                  <p className="text-xs text-gray-500">
                    نوع: {c.type ?? '—'} | سهم مالک: {c.owner_share ?? '—'}٪
                  </p>
                </div>
                <Button type="button" size="sm" onClick={() => acceptMutation.mutate(c.id)} disabled={acceptMutation.isPending}>
                  <span className="inline-flex items-center gap-1">
                    <CheckCircleIcon className="h-4 w-4" />
                    پذیرش
                  </span>
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">به اشتراک گذاشته شده با من (فعال)</h2>
        <div className="space-y-2">
          {sharedPayload?.length ? (
            sharedPayload.map((item) => (
              <div
                key={item.collaboration_id}
                className="rounded-xl border border-gray-200 bg-white p-3 shadow dark:border-gray-700 dark:bg-gray-900"
              >
                <p className="font-medium">آیتم {item.item_id}</p>
                <p className="text-sm text-gray-500">مالک: {item.owner_agent_id}</p>
                <p className="mt-1 text-xs text-gray-400">
                  سهم من: {item.my_share ?? '—'}٪ | سهم مالک: {item.owner_share ?? '—'}٪
                </p>
              </div>
            ))
          ) : (
            <p className="text-sm text-gray-500">موردی نیست.</p>
          )}
        </div>
      </div>

      <Modal open={shareOpen} onClose={() => setShareOpen(false)} title="اشتراک با مشاور">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!selectedItem) return
            const fd = new FormData(e.currentTarget)
            shareMutation.mutate({
              collaborator_id: String(fd.get('collaborator_id') || '').trim(),
              collaboration_type: selectedItem.type,
              item_id: selectedItem.id,
              owner_share: Number(fd.get('owner_share') || 50),
              can_edit: fd.get('can_edit') === 'on',
              can_see_client: fd.get('can_see_client') === 'on',
            })
          }}
        >
          <div className="space-y-4">
            <input
              name="collaborator_id"
              placeholder="شناسه مشاور (UUID)"
              className="w-full rounded-lg border border-gray-300 p-2 dark:border-gray-600 dark:bg-gray-800"
              dir="ltr"
              required
            />
            <div>
              <label className="mb-1 block text-sm">سهم مالک (درصد)</label>
              <input
                name="owner_share"
                type="number"
                defaultValue={50}
                min={1}
                max={99}
                className="w-full rounded-lg border border-gray-300 p-2 dark:border-gray-600 dark:bg-gray-800"
              />
            </div>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="can_edit" />
              <span className="text-sm">مجوز ویرایش</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="can_see_client" />
              <span className="text-sm">مشاهده اطلاعات مشتری</span>
            </label>
            <Button type="submit" fullWidth loading={shareMutation.isPending}>
              ارسال درخواست
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
