// filename: src/pages/consultant/ListingsPage.tsx
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import api from '@/lib/api'
import { normalizeProperties, propertyDealTag, propertyDisplayPrice, propertyTitle } from '@/lib/propertyTypes'
import { formatPrice } from '@/lib/utils'

export function ListingsPage() {
  const { data: listings = [], isLoading } = useQuery({
    queryKey: ['agent-listings'],
    queryFn: async () => {
      const { data } = await api.get<unknown>('/agent/listings')
      return normalizeProperties(data)
    },
  })

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">آگهی‌های من</h2>
          <p className="text-sm text-gray-500">املاک ثبت‌شده برای فروش یا اجاره</p>
        </div>
        <Link to="/listing">
          <Button type="button" size="sm">
            + آگهی جدید
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : listings.length === 0 ? (
        <Card>
          <p className="text-sm text-gray-500">آگهی‌ای ثبت نکرده‌اید.</p>
          <Link to="/listing" className="mt-3 inline-block text-primary underline dark:text-accent">
            ثبت اولین آگهی
          </Link>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {listings.map((p) => (
            <Card key={p.id}>
              <CardTitle className="text-base">{propertyTitle(p)}</CardTitle>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{p.address}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary dark:bg-accent/15 dark:text-accent">
                  {propertyDealTag(p)}
                </span>
                <span className="font-semibold text-primary dark:text-accent">
                  {formatPrice(propertyDisplayPrice(p))}
                </span>
                <span className="text-gray-500">{p.area} متر</span>
                <span className="text-gray-500">وضعیت: {p.status}</span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
