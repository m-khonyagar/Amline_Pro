// filename: src/components/admin/PropertyAmenities.tsx
import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'

export type Amenities = {
  bathroom: number
  heating_system: string
  cooling_system: string
  kitchen: string
  water: boolean
  electricity: boolean
  gas: boolean
  sewage: boolean
  telephone: boolean
  parking: boolean
  storage: boolean
  elevator: boolean
  other: string
}

type Item =
  | { key: keyof Amenities; label: string; type: 'boolean' }
  | { key: keyof Amenities; label: string; type: 'number' }
  | { key: keyof Amenities; label: string; type: 'text' }

const amenitiesList: Item[] = [
  { key: 'bathroom', label: 'سرویس بهداشتی', type: 'number' },
  { key: 'heating_system', label: 'سیستم گرمایشی', type: 'text' },
  { key: 'cooling_system', label: 'سیستم سرمایشی', type: 'text' },
  { key: 'kitchen', label: 'آشپزخانه', type: 'text' },
  { key: 'water', label: 'آب', type: 'boolean' },
  { key: 'electricity', label: 'برق', type: 'boolean' },
  { key: 'gas', label: 'گاز', type: 'boolean' },
  { key: 'sewage', label: 'فاضلاب', type: 'boolean' },
  { key: 'telephone', label: 'تلفن', type: 'boolean' },
  { key: 'parking', label: 'پارکینگ', type: 'boolean' },
  { key: 'storage', label: 'انبار', type: 'boolean' },
  { key: 'elevator', label: 'آسانسور', type: 'boolean' },
  { key: 'other', label: 'سایر', type: 'text' },
]

const fieldClass = 'w-full max-w-[10rem] rounded-lg border border-gray-200 px-2 py-1 text-sm dark:border-gray-600 dark:bg-gray-900'

export function PropertyAmenities({ propertyId }: { propertyId: string }) {
  const qc = useQueryClient()
  const [isEditing, setIsEditing] = useState(false)
  const [amenities, setAmenities] = useState<Amenities | null>(null)
  const { showToast } = useToast()

  const { data, isLoading } = useQuery({
    queryKey: ['admin-property-amenities', propertyId],
    queryFn: async () => {
      const { data: d } = await api.get<Amenities>(`/admin/properties/${propertyId}/amenities`)
      return d
    },
    enabled: Boolean(propertyId),
  })

  useEffect(() => {
    if (data) setAmenities(data)
  }, [data])

  const updateMutation = useMutation({
    mutationFn: async (updated: Amenities) => {
      await api.patch(`/admin/properties/${propertyId}/amenities`, updated)
    },
    onSuccess: async () => {
      showToast('امکانات ملک به‌روزرسانی شد', 'success')
      setIsEditing(false)
      await qc.invalidateQueries({ queryKey: ['admin-property-amenities', propertyId] })
    },
    onError: (e) => {
      showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'ذخیره انجام نشد', 'error')
    },
  })

  if (isLoading || !amenities) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300" dir="rtl">
        <Spinner className="h-5 w-5" />
        در حال بارگذاری...
      </div>
    )
  }

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-50">امکانات ملک</h3>
        <Button variant="outline" size="sm" type="button" onClick={() => setIsEditing(!isEditing)}>
          {isEditing ? 'انصراف' : 'ویرایش'}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {amenitiesList.map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between gap-2 rounded-xl bg-gray-50 p-3 dark:bg-gray-900/60"
          >
            <span className="text-sm text-gray-800 dark:text-gray-200">{item.label}</span>
            {isEditing ? (
              item.type === 'boolean' ? (
                <input
                  type="checkbox"
                  checked={Boolean(amenities[item.key])}
                  onChange={(e) => setAmenities({ ...amenities, [item.key]: e.target.checked })}
                  className="h-5 w-5 rounded border-gray-300"
                />
              ) : item.type === 'number' ? (
                <input
                  type="number"
                  min={0}
                  value={amenities[item.key] as number}
                  onChange={(e) =>
                    setAmenities({
                      ...amenities,
                      [item.key]: Number.parseInt(e.target.value, 10) || 0,
                    })
                  }
                  className={fieldClass}
                />
              ) : (
                <input
                  type="text"
                  value={amenities[item.key] as string}
                  onChange={(e) => setAmenities({ ...amenities, [item.key]: e.target.value })}
                  className={fieldClass}
                />
              )
            ) : (
              <span className="text-sm text-gray-700 dark:text-gray-200">
                {item.type === 'boolean'
                  ? amenities[item.key]
                    ? '✓'
                    : '✗'
                  : (amenities[item.key]?.toString() ?? '-') || '-'}
              </span>
            )}
          </div>
        ))}
      </div>

      {isEditing && (
        <Button
          type="button"
          fullWidth
          loading={updateMutation.isPending}
          onClick={() => updateMutation.mutate(amenities)}
        >
          ذخیره تغییرات
        </Button>
      )}
    </div>
  )
}
