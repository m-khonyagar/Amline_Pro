import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { UserGroupIcon, UserPlusIcon, ChartBarIcon } from '@heroicons/react/24/outline'
import api from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/hooks/useToast'

type TeamRow = {
  id: string
  name: string
  leader_id?: string
  listing_quota?: number
  members_count?: number
}

type MemberRow = {
  id: string
  user_id: string
  full_name: string | null
  mobile: string | null
  role: string
}

type QuotaData = {
  listing_used?: number
  listing_quota?: number
  requirement_used?: number
  requirement_quota?: number
}

export function TeamManagementPage() {
  const [selectedTeam, setSelectedTeam] = useState<TeamRow | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const y = new Date().getFullYear()
  const m = new Date().getMonth() + 1

  const { data: teams, refetch: refetchTeams } = useQuery({
    queryKey: ['agent-teams-my'],
    queryFn: async () => {
      const res = await api.get<{ teams: TeamRow[] }>('/agent/teams/my')
      return res.data.teams
    },
  })

  const { data: members } = useQuery({
    queryKey: ['team-members', selectedTeam?.id],
    queryFn: async () => {
      if (!selectedTeam) return []
      const res = await api.get<{ members: MemberRow[] }>(`/agent/teams/${selectedTeam.id}/members`)
      return res.data.members
    },
    enabled: !!selectedTeam,
  })

  const { data: quota } = useQuery({
    queryKey: ['agent-quota', y, m],
    queryFn: async () => {
      const res = await api.get<QuotaData>('/agent/quota', { params: { year: y, month: m } })
      return res.data
    },
  })

  const createTeamMutation = useMutation({
    mutationFn: async (payload: {
      name: string
      description: string
      listing_quota: number
      requirement_quota: number
    }) => {
      const res = await api.post('/agent/teams', payload)
      return res.data
    },
    onSuccess: () => {
      showToast('تیم با موفقیت ایجاد شد', 'success')
      setCreateOpen(false)
      void refetchTeams()
      void queryClient.invalidateQueries({ queryKey: ['agent-teams-my'] })
    },
    onError: () => showToast('ایجاد تیم انجام نشد', 'error'),
  })

  const addMemberMutation = useMutation({
    mutationFn: async ({ teamId, userId, role }: { teamId: string; userId: string; role: string }) => {
      await api.post(`/agent/teams/${teamId}/members`, null, {
        params: { user_id: userId, role },
      })
    },
    onSuccess: async () => {
      showToast('عضو با موفقیت اضافه شد', 'success')
      await queryClient.invalidateQueries({ queryKey: ['team-members', selectedTeam?.id] })
      void refetchTeams()
    },
    onError: () => showToast('شناسه کاربر باید معتبر (UUID) باشد یا دسترسی ندارید', 'error'),
  })

  return (
    <div className="mx-auto max-w-4xl p-4" dir="rtl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">مدیریت تیم</h1>
        <Button type="button" onClick={() => setCreateOpen(true)}>
          <span className="inline-flex items-center gap-1">
            <UserPlusIcon className="h-5 w-5" />
            تیم جدید
          </span>
        </Button>
      </div>

      <div className="mb-6 rounded-xl bg-gradient-to-r from-primary to-emerald-800 p-4 text-white shadow dark:from-primary dark:to-emerald-900">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm opacity-90">سهمیه این ماه</p>
            <p className="mt-1 text-2xl font-bold">
              {quota?.listing_used ?? 0}/{quota?.listing_quota ?? '—'} آگهی
            </p>
            <p className="mt-1 text-sm">
              {quota?.requirement_used ?? 0}/{quota?.requirement_quota ?? '—'} نیازمندی
            </p>
          </div>
          <ChartBarIcon className="h-12 w-12 opacity-50" aria-hidden />
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {teams?.map((team) => (
          <button
            key={team.id}
            type="button"
            onClick={() => setSelectedTeam(team)}
            className={`rounded-xl border border-gray-200 bg-white p-4 text-right shadow transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:hover:bg-gray-800 ${
              selectedTeam?.id === team.id ? 'ring-2 ring-primary dark:ring-accent' : ''
            }`}
          >
            <div className="flex items-center gap-3">
              <UserGroupIcon className="h-8 w-8 shrink-0 text-primary dark:text-accent" />
              <div>
                <h3 className="font-semibold">{team.name}</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {team.members_count != null ? `${team.members_count} عضو` : 'تیم'}
                </p>
              </div>
            </div>
          </button>
        ))}
      </div>

      {selectedTeam && (
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow dark:border-gray-700 dark:bg-gray-900">
          <h2 className="mb-4 text-lg font-semibold">{selectedTeam.name}</h2>

          <div className="mb-4">
            <h3 className="mb-2 font-medium">اعضای تیم</h3>
            <div className="space-y-2">
              {members?.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between rounded-lg bg-gray-50 p-2 dark:bg-gray-800"
                >
                  <span>{member.full_name || member.mobile || member.user_id}</span>
                  <span className="text-sm text-gray-500">{member.role}</span>
                </div>
              ))}
              {!members?.length && <p className="text-sm text-gray-500">هنوز عضوی ثبت نشده.</p>}
            </div>
          </div>

          <div className="border-t border-gray-200 pt-4 dark:border-gray-700">
            <h3 className="mb-2 font-medium">افزودن عضو جدید</h3>
            <p className="mb-2 text-xs text-gray-500">شناسه کاربر باید UUID معتبر باشد (از پنل ادمین).</p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const form = e.currentTarget
                const fd = new FormData(form)
                const userId = String(fd.get('user_id') || '').trim()
                const role = String(fd.get('role') || 'member')
                if (!userId) return
                addMemberMutation.mutate({ teamId: selectedTeam.id, userId, role })
                form.reset()
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                name="user_id"
                placeholder="شناسه کاربر (UUID)"
                className="min-w-[200px] flex-1 rounded-lg border border-gray-300 p-2 dark:border-gray-600 dark:bg-gray-800"
                dir="ltr"
                required
              />
              <select name="role" className="rounded-lg border border-gray-300 p-2 dark:border-gray-600 dark:bg-gray-800">
                <option value="member">عضو</option>
                <option value="admin">مدیر</option>
                <option value="viewer">بیننده</option>
              </select>
              <Button type="submit" size="sm" disabled={addMemberMutation.isPending}>
                افزودن
              </Button>
            </form>
          </div>
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="ایجاد تیم جدید">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const fd = new FormData(e.currentTarget)
            createTeamMutation.mutate({
              name: String(fd.get('name') || ''),
              description: String(fd.get('description') || ''),
              listing_quota: Number(fd.get('listing_quota') || 10),
              requirement_quota: Number(fd.get('requirement_quota') || 5),
            })
          }}
        >
          <div className="space-y-4">
            <input
              name="name"
              placeholder="نام تیم"
              className="w-full rounded-lg border border-gray-300 p-2 dark:border-gray-600 dark:bg-gray-800"
              required
            />
            <textarea
              name="description"
              placeholder="توضیحات"
              rows={3}
              className="w-full rounded-lg border border-gray-300 p-2 dark:border-gray-600 dark:bg-gray-800"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                name="listing_quota"
                type="number"
                placeholder="سهمیه آگهی ماهانه"
                className="w-full rounded-lg border border-gray-300 p-2 dark:border-gray-600 dark:bg-gray-800"
                defaultValue={50}
              />
              <input
                name="requirement_quota"
                type="number"
                placeholder="سهمیه نیازمندی ماهانه"
                className="w-full rounded-lg border border-gray-300 p-2 dark:border-gray-600 dark:bg-gray-800"
                defaultValue={100}
              />
            </div>
            <Button type="submit" fullWidth loading={createTeamMutation.isPending}>
              ایجاد تیم
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
