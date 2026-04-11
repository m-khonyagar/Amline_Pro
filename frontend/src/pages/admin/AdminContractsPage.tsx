// filename: src/pages/admin/AdminContractsPage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { PaginationBar } from '@/components/admin/PaginationBar'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'
import { formatPrice } from '@/lib/utils'

type ContractRow = {
  id: string
  contract_number: string
  property_address: string
  rent_amount: number
  deposit_amount: number
  status: string
  tracking_code: string | null
  created_at: string | null
}

type ListResponse = {
  items: ContractRow[]
  contracts: ContractRow[]
  total: number
  page: number
  pages: number
}

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950'

const STATUSES = [
  { value: '', label: 'همه وضعیت‌ها' },
  { value: 'draft', label: 'پیش‌نویس' },
  { value: 'pending_signatures', label: 'در انتظار امضا' },
  { value: 'signed', label: 'امضا شده' },
  { value: 'active', label: 'فعال' },
  { value: 'terminated', label: 'فسخ' },
  { value: 'expired', label: 'منقضی' },
]

const STATUS_LABELS: Record<string, string> = {
  draft: 'پیش‌نویس',
  pending_signatures: 'در انتظار امضا',
  signed: 'امضا شده',
  active: 'فعال',
  terminated: 'فسخ',
  expired: 'منقضی',
}

export function AdminContractsPage() {
  const { showToast } = useToast()
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const limit = 15
  const [search, setSearch] = useState('')
  const [searchDebounced, setSearchDebounced] = useState('')
  const [status, setStatus] = useState('')

  const [editRow, setEditRow] = useState<ContractRow | null>(null)
  const [nextStatus, setNextStatus] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['admin-contracts', page, searchDebounced, status],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, limit }
      if (searchDebounced.trim()) params.search = searchDebounced.trim()
      if (status) params.status = status
      const { data: d } = await api.get<ListResponse>('/admin/contracts', { params })
      return d
    },
  })

  const patchMutation = useMutation({
    mutationFn: async ({ id, status: st }: { id: string; status: string }) => {
      await api.patch(`/admin/contracts/${id}`, { status: st })
    },
    onSuccess: () => {
      showToast('وضعیت قرارداد به‌روز شد', 'success')
      setEditRow(null)
      void qc.invalidateQueries({ queryKey: ['admin-contracts'] })
    },
    onError: (e) => {
      showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error')
    },
  })

  const items = data?.items ?? data?.contracts ?? []
  const total = data?.total ?? 0
  const pages = data?.pages ?? 1

  return (
    <div className="space-y-4" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-50">مدیریت قراردادها</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          فیلتر، جستجو و تغییر وضعیت؛ نمایش کد رهگیری در صورت ثبت
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950 md:flex-row md:flex-wrap md:items-end">
        <label className="min-w-[200px] flex-1">
          <span className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">جستجو (شماره / آدرس)</span>
          <input
            className={inputClass}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (setSearchDebounced(search), setPage(1))}
            placeholder="جستجو..."
          />
        </label>
        <label className="w-full min-w-[160px] md:w-48">
          <span className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">وضعیت</span>
          <select
            className={inputClass}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(1)
            }}
          >
            {STATUSES.map((s) => (
              <option key={s.value || 'all'} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <Button
          type="button"
          onClick={() => {
            setSearchDebounced(search)
            setPage(1)
          }}
        >
          اعمال
        </Button>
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
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">شماره</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">کد رهگیری</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">آدرس</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">اجاره</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">وضعیت</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-500">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {items.map((c) => (
                  <tr key={c.id} className="bg-white dark:bg-gray-950">
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{c.contract_number}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs" dir="ltr" title={c.tracking_code ?? ''}>
                      {c.tracking_code ?? '—'}
                    </td>
                    <td className="max-w-xs truncate px-3 py-2">{c.property_address}</td>
                    <td className="whitespace-nowrap px-3 py-2">{formatPrice(c.rent_amount)}</td>
                    <td className="px-3 py-2">{STATUS_LABELS[c.status] ?? c.status}</td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditRow(c)
                          setNextStatus(c.status)
                        }}
                      >
                        تغییر وضعیت
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {items.length === 0 ? (
              <p className="p-6 text-center text-sm text-gray-500">قراردادی نیست.</p>
            ) : null}
          </div>
          <PaginationBar page={page} pages={pages} total={total} onPageChange={setPage} />
        </>
      )}

      <Modal open={!!editRow} onClose={() => setEditRow(null)} title="تغییر وضعیت قرارداد" size="sm">
        {editRow ? (
          <div className="space-y-4 text-right">
            <p className="text-sm text-gray-600 dark:text-gray-400">{editRow.contract_number}</p>
            <label className="block space-y-1">
              <span className="text-sm font-medium">وضعیت جدید</span>
              <select className={inputClass} value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                {STATUSES.filter((s) => s.value).map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={() => setEditRow(null)}>
                انصراف
              </Button>
              <Button
                type="button"
                loading={patchMutation.isPending}
                onClick={() => patchMutation.mutate({ id: editRow.id, status: nextStatus })}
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
