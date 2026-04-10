// filename: src/pages/MarketPage.tsx
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ListingCard } from '@/components/market/ListingCard'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'

type Filter = 'all' | 'buy' | 'lease' | 'land'

const demoListings = [
  { id: '1', title: 'آپارتمان ۹۰ متری ولنجک', price: 12500000000, area: 90, tag: 'خرید' },
  { id: '2', title: 'اجاره دفتر کار ونک', price: 850000000, area: 65, tag: 'اجاره' },
  { id: '3', title: 'زمین مسکونی ۲۰۰ متری', price: 45000000000, area: 200, tag: 'زمین' },
  { id: '4', title: 'ویلای دوبلکس شمال', price: 32000000000, area: 180, tag: 'خرید' },
]

export function MarketPage() {
  const { showToast } = useToast()
  const [filter, setFilter] = useState<Filter>('all')

  const items = useMemo(() => {
    if (filter === 'all') return demoListings
    if (filter === 'buy') return demoListings.filter((x) => x.tag === 'خرید')
    if (filter === 'lease') return demoListings.filter((x) => x.tag === 'اجاره')
    return demoListings.filter((x) => x.tag === 'زمین')
  }, [filter])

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
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">نمونهٔ نمایشی آگهی‌ها مطابق طرح Design</p>
      </div>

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

      <div className="flex justify-end">
        <Button
          type="button"
          variant="secondary"
          onClick={() => showToast('جستجوی پیشرفته به‌زودی فعال می‌شود', 'success')}
        >
          جستجوی دمو
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((l) => (
          <ListingCard
            key={l.id}
            {...l}
            onSelect={(id) => showToast(`جزئیات آگهی ${id} (دمو)`, 'success')}
          />
        ))}
      </div>
    </div>
  )
}
