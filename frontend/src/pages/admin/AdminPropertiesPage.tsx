// filename: src/pages/admin/AdminPropertiesPage.tsx
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { PaginationBar } from '@/components/admin/PaginationBar'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'

type PropertyRow = {
  id: string
  address: string
  property_type: string
  status: string
  city?: string | null
  area?: number | null
  owner_id: string
}

export function AdminPropertiesPage() {
  const { showToast } = useToast()
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const limit = 20

  const { data, isLoading } = useQuery({
    queryKey: ['admin-properties', page],
    queryFn: async () => {
      const { data: d } = await api.get<{ properties: PropertyRow[]; total: number }>('/admin/properties', {
        params: { page, limit },
      })
      return d
    },
  })

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await api.patch(`/admin/properties/${id}/status`, null, { params: { status } })
    },
    onSuccess: () => {
      showToast('وضعیت ملک به‌روزرسانی شد', 'success')
      void qc.invalidateQueries({ queryKey: ['admin-properties'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/admin/properties/${id}`)
    },
    onSuccess: () => {
      showToast('ملک حذف شد', 'success')
      void qc.invalidateQueries({ queryKey: ['admin-properties'] })
    },
    onError: (e) => showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error'),
  })

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / limit))

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold">مدیریت املاک</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">بررسی و تأیید آگهی‌های منتشرشده</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-gray-800">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-4 py-3 text-right">آدرس</th>
                  <th className="px-4 py-3 text-right">نوع</th>
                  <th className="px-4 py-3 text-right">وضعیت</th>
                  <th className="px-4 py-3 text-right">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {(data?.properties ?? []).map((p) => (
                  <tr key={p.id} className="border-t border-gray-100 dark:border-gray-800">
                    <td className="px-4 py-3">
                      <p className="font-medium">{p.address}</p>
                      <p className="text-xs text-gray-500">{p.city ?? ''} · {p.area ?? '—'} متر</p>
                    </td>
                    <td className="px-4 py-3">{p.property_type}</td>
                    <td className="px-4 py-3">{p.status}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {p.status !== 'available' && (
                          <Button type="button" size="sm" variant="outline" onClick={() => statusMutation.mutate({ id: p.id, status: 'available' })}>
                            فعال
                          </Button>
                        )}
                        {p.status !== 'inactive' && (
                          <Button type="button" size="sm" variant="outline" onClick={() => statusMutation.mutate({ id: p.id, status: 'inactive' })}>
                            غیرفعال
                          </Button>
                        )}
                        <Button type="button" size="sm" variant="danger" onClick={() => deleteMutation.mutate(p.id)}>
                          حذف
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} pages={totalPages} total={data?.total ?? 0} onPageChange={setPage} />
        </>
      )}
    </div>
  )
}
