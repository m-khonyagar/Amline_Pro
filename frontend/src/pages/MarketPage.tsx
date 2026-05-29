// filename: src/pages/MarketPage.tsx
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { ListingCard } from '@/components/market/ListingCard'
import { PropertyDetailModal } from '@/components/market/PropertyDetailModal'
import { Spinner } from '@/components/ui/Spinner'
import api from '@/lib/api'
import {
  normalizeProperties,
  propertyDealTag,
  propertyDisplayPrice,
  propertyTitle,
  type PropertyItem,
} from '@/lib/propertyTypes'
import { cn } from '@/lib/utils'

type Filter = 'all' | 'buy' | 'lease' | 'land'

export function MarketPage() {
  const [filter, setFilter] = useState<Filter>('all')
  const [city, setCity] = useState('')
  const [searchCity, setSearchCity] = useState('')
  const [selected, setSelected] = useState<PropertyItem | null>(null)

  const { data: properties = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['market-properties', searchCity],
    queryFn: async () => {
      const { data } = await api.get<unknown>('/properties/search', {
        params: { city: searchCity || undefined, limit: 50 },
      })
      return normalizeProperties(data)
    },
  })

  const items = useMemo(() => {
    return properties.filter((p) => {
      if (filter === 'all') return true
      const tag = propertyDealTag(p)
      if (filter === 'buy') return tag === 'خرید'
      if (filter === 'lease') return tag === 'اجاره'
      return tag === 'زمین'
    })
  }, [properties, filter])

  const chips: { id: Filter; label: string }[] = [
    { id: 'all', label: 'همه' },
    { id: 'buy', label: 'خرید' },
    { id: 'lease', label: 'اجاره' },
    { id: 'land', label: 'زمین' },
  ]

  return (
    <div className="space-y-6">
      <div className="text-right">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-50">بازار املاک</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">جستجو و مشاهده آگهی‌های منتشرشده</p>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-wrap gap-2 justify-end">
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilter(c.id)}
              className={cn(
                'rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
                filter === c.id
                  ? 'bg-primary text-white dark:bg-accent dark:text-gray-900'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-900 dark:text-gray-200'
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex w-full gap-2 md:max-w-md">
          <input
            placeholder="شهر..."
            className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-right dark:border-gray-700 dark:bg-gray-950"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && setSearchCity(city.trim())}
          />
          <Button type="button" variant="secondary" onClick={() => setSearchCity(city.trim())}>
            جستجو
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-right text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <p>بارگذاری آگهی‌ها ناموفق بود.</p>
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>
            تلاش مجدد
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-gray-700">
          آگهی‌ای یافت نشد. فیلترها را تغییر دهید یا بعداً مراجعه کنید.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((l) => (
            <ListingCard
              key={l.id}
              id={l.id}
              title={propertyTitle(l)}
              price={propertyDisplayPrice(l)}
              area={l.area ?? 0}
              imageUrl={l.main_image ?? undefined}
              tag={propertyDealTag(l)}
              onSelect={() => setSelected(l)}
            />
          ))}
        </div>
      )}

      <PropertyDetailModal property={selected} onClose={() => setSelected(null)} />
    </div>
  )
}
