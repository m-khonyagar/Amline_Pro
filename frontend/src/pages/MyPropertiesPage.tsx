// filename: src/pages/MyPropertiesPage.tsx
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

export type MyProperty = {
  id: string
  address: string
  area: number
  rooms: number
  property_type: string
  year_built?: number | null
  description?: string | null
}

function normalizeProperties(payload: unknown): MyProperty[] {
  if (Array.isArray(payload)) return payload as MyProperty[]
  if (!payload || typeof payload !== 'object') return []
  const o = payload as { properties?: MyProperty[]; items?: MyProperty[] }
  return o.properties ?? o.items ?? []
}

export function MyPropertiesPage() {
  const { isAuthenticated } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<MyProperty | null>(null)

  const { data: properties = [], isLoading } = useQuery({
    queryKey: ['my-properties'],
    queryFn: async () => {
      const { data } = await api.get<unknown>('/properties/my')
      return normalizeProperties(data)
    },
    enabled: isAuthenticated,
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/properties/${id}`)
    },
    onSuccess: () => {
      showToast('ملک حذف شد', 'success')
      void queryClient.invalidateQueries({ queryKey: ['my-properties'] })
    },
    onError: () => showToast('حذف ناموفق بود', 'error'),
  })

  if (!isAuthenticated) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardTitle className="text-right">املاک من</CardTitle>
        <p className="mt-2 text-right text-sm text-gray-600 dark:text-gray-300">
          برای مدیریت املاک وارد شوید.
        </p>
        <Link className="mt-4 inline-block text-primary underline dark:text-accent" to="/login">
          ورود
        </Link>
      </Card>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 text-right sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">املاک من</h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">ثبت و ویرایش املاک ثبت‌شده توسط شما</p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)}>
          + ملک جدید
        </Button>
      </div>

      {isLoading ? (
        <p className="text-center text-gray-500">در حال بارگذاری...</p>
      ) : properties.length === 0 ? (
        <Card>
          <p className="text-right text-sm text-gray-600 dark:text-gray-300">هنوز ملکی ثبت نکرده‌اید.</p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {properties.map((p) => (
            <Card key={p.id}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 text-right">
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100">{p.address}</h3>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                    {p.area} متر • {p.rooms} اتاق • {typeFa(p.property_type)}
                  </p>
                </div>
                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditing(p)}>
                    ویرایش
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      if (window.confirm('آیا از حذف این ملک اطمینان دارید؟')) deleteMutation.mutate(p.id)
                    }}
                  >
                    حذف
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="ثبت ملک جدید" size="md">
        <PropertyForm
          onSuccess={() => setCreateOpen(false)}
          onCancel={() => setCreateOpen(false)}
        />
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="ویرایش ملک" size="md">
        {editing ? (
          <PropertyForm
            property={editing}
            onSuccess={() => setEditing(null)}
            onCancel={() => setEditing(null)}
          />
        ) : null}
      </Modal>
    </div>
  )
}

function typeFa(t: string) {
  const m: Record<string, string> = {
    apartment: 'آپارتمان',
    villa: 'ویلا',
    land: 'زمین',
    commercial: 'تجاری',
  }
  return m[t] ?? t
}

function PropertyForm({
  property,
  onSuccess,
  onCancel,
}: {
  property?: MyProperty
  onSuccess: () => void
  onCancel: () => void
}) {
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      if (property) {
        await api.put(`/properties/${property.id}`, data)
      } else {
        await api.post('/properties', data)
      }
    },
    onSuccess: () => {
      showToast(property ? 'ملک ویرایش شد' : 'ملک ثبت شد', 'success')
      void queryClient.invalidateQueries({ queryKey: ['my-properties'] })
      onSuccess()
    },
    onError: (e) => {
      showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'خطا', 'error')
    },
  })

  return (
    <form
      className="space-y-4 text-right"
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        mutation.mutate({
          address: fd.get('address'),
          area: Number(fd.get('area')),
          rooms: Number(fd.get('rooms')),
          property_type: fd.get('property_type'),
          year_built: fd.get('year_built') ? Number(fd.get('year_built')) : undefined,
          description: fd.get('description') || undefined,
        })
      }}
    >
      <label className="block space-y-1">
        <span className="text-sm font-medium">آدرس کامل</span>
        <input
          name="address"
          required
          defaultValue={property?.address}
          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-sm font-medium">متراژ</span>
          <input
            name="area"
            type="number"
            required
            min={1}
            defaultValue={property?.area}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">تعداد اتاق</span>
          <input
            name="rooms"
            type="number"
            required
            min={0}
            defaultValue={property?.rooms}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
          />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-sm font-medium">نوع ملک</span>
        <select
          name="property_type"
          required
          defaultValue={property?.property_type ?? 'apartment'}
          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
        >
          <option value="apartment">آپارتمان</option>
          <option value="villa">ویلا</option>
          <option value="land">زمین</option>
          <option value="commercial">تجاری</option>
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium">سال ساخت</span>
        <input
          name="year_built"
          type="number"
          defaultValue={property?.year_built ?? ''}
          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium">توضیحات</span>
        <textarea
          name="description"
          rows={3}
          defaultValue={property?.description ?? ''}
          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950"
        />
      </label>
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel}>
          انصراف
        </Button>
        <Button type="submit" className="flex-1" loading={mutation.isPending}>
          {property ? 'ذخیره' : 'ثبت'}
        </Button>
      </div>
    </form>
  )
}
