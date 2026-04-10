// filename: src/pages/admin/AdminUsersPage.tsx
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

type UserRow = {
  id: string
  mobile: string
  full_name: string | null
  role: string
  trust_score: number
  is_active: boolean
  created_at: string | null
}

type ListResponse = {
  items: UserRow[]
  total: number
  page: number
  pages: number
}

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950'

const ROLES = [
  { value: '', label: 'همه نقش‌ها' },
  { value: 'user', label: 'کاربر' },
  { value: 'agent', label: 'مشاور' },
  { value: 'admin', label: 'ادمین' },
  { value: 'moderator', label: 'ناظر' },
]

export function AdminUsersPage() {
  const { showToast } = useToast()
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const limit = 15
  const [search, setSearch] = useState('')
  const [searchDebounced, setSearchDebounced] = useState('')
  const [role, setRole] = useState('')
  const [activeFilter, setActiveFilter] = useState<'all' | 'true' | 'false'>('all')

  const [editUser, setEditUser] = useState<UserRow | null>(null)
  const [editRole, setEditRole] = useState('')
  const [editActive, setEditActive] = useState(true)

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', page, searchDebounced, role, activeFilter],
    queryFn: async () => {
      const params: Record<string, string | number | boolean> = { page, limit }
      if (searchDebounced.trim()) params.search = searchDebounced.trim()
      if (role) params.role = role
      if (activeFilter === 'true') params.active_only = true
      if (activeFilter === 'false') params.active_only = false
      const { data: d } = await api.get<ListResponse>('/admin/users', { params })
      return d
    },
  })

  const patchMutation = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: { is_active?: boolean; role?: string } }) => {
      await api.patch(`/admin/users/${id}`, body)
    },
    onSuccess: () => {
      showToast('ذخیره شد', 'success')
      setEditUser(null)
      void qc.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (e) => {
      showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error')
    },
  })

  const applySearch = () => {
    setSearchDebounced(search)
    setPage(1)
  }

  const items = data?.items ?? []
  const total = data?.total ?? 0
  const pages = data?.pages ?? 1

  return (
    <div className="space-y-4" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-50">کاربران</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">مدیریت نقش، جستجو و وضعیت فعال بودن</p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950 md:flex-row md:flex-wrap md:items-end">
        <label className="min-w-[200px] flex-1">
          <span className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">جستجو (موبایل / نام)</span>
          <input
            className={inputClass}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && applySearch()}
            placeholder="جستجو..."
          />
        </label>
        <label className="w-full min-w-[140px] md:w-44">
          <span className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">نقش</span>
          <select
            className={inputClass}
            value={role}
            onChange={(e) => {
              setRole(e.target.value)
              setPage(1)
            }}
          >
            {ROLES.map((r) => (
              <option key={r.value || 'all'} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <label className="w-full min-w-[140px] md:w-44">
          <span className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">وضعیت</span>
          <select
            className={inputClass}
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value as 'all' | 'true' | 'false')
              setPage(1)
            }}
          >
            <option value="all">همه</option>
            <option value="true">فعال</option>
            <option value="false">غیرفعال</option>
          </select>
        </label>
        <Button type="button" onClick={applySearch}>
          اعمال جستجو
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-gray-800">
            <table className="min-w-full divide-y divide-gray-200 text-right dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">موبایل</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">نام</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">نقش</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">امتیاز</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">فعال</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {items.map((u) => (
                  <tr key={u.id} className="bg-white dark:bg-gray-950">
                    <td className="whitespace-nowrap px-3 py-2 text-sm" dir="ltr">
                      {u.mobile}
                    </td>
                    <td className="px-3 py-2 text-sm">{u.full_name ?? '—'}</td>
                    <td className="px-3 py-2 text-sm">{u.role}</td>
                    <td className="px-3 py-2 text-sm">{u.trust_score}</td>
                    <td className="px-3 py-2 text-sm">
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs',
                          u.is_active
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/40'
                            : 'bg-red-100 text-red-800 dark:bg-red-900/40'
                        )}
                      >
                        {u.is_active ? 'بله' : 'خیر'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <div className="flex flex-wrap gap-1 justify-end">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditUser(u)
                            setEditRole(u.role)
                            setEditActive(u.is_active)
                          }}
                        >
                          ویرایش
                        </Button>
                        <Button
                          type="button"
                          variant={u.is_active ? 'danger' : 'secondary'}
                          size="sm"
                          loading={patchMutation.isPending}
                          onClick={() =>
                            patchMutation.mutate({ id: u.id, body: { is_active: !u.is_active } })
                          }
                        >
                          {u.is_active ? 'غیرفعال' : 'فعال‌سازی'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {items.length === 0 ? (
              <p className="p-6 text-center text-sm text-gray-500">رکوردی نیست.</p>
            ) : null}
          </div>
          <PaginationBar page={page} pages={pages} total={total} onPageChange={setPage} />
        </>
      )}

      <Modal
        open={!!editUser}
        onClose={() => setEditUser(null)}
        title="ویرایش کاربر"
        size="md"
      >
        {editUser ? (
          <div className="space-y-4 text-right">
            <p className="text-sm text-gray-600 dark:text-gray-400" dir="ltr">
              {editUser.mobile}
            </p>
            <label className="block space-y-1">
              <span className="text-sm font-medium">نقش</span>
              <select
                className={inputClass}
                value={editRole}
                onChange={(e) => setEditRole(e.target.value)}
              >
                <option value="user">کاربر</option>
                <option value="agent">مشاور</option>
                <option value="admin">ادمین</option>
                <option value="moderator">ناظر</option>
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={editActive} onChange={(e) => setEditActive(e.target.checked)} />
              <span className="text-sm">حساب فعال</span>
            </label>
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={() => setEditUser(null)}>
                انصراف
              </Button>
              <Button
                type="button"
                loading={patchMutation.isPending}
                onClick={() =>
                  patchMutation.mutate({
                    id: editUser.id,
                    body: { role: editRole as 'user' | 'agent' | 'admin' | 'moderator', is_active: editActive },
                  })
                }
              >
                ذخیره
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
