// filename: src/components/market/PropertyDetailModal.tsx
import { Modal } from '@/components/ui/Modal'
import { type PropertyItem, propertyDealTag, propertyDisplayPrice, propertyTitle, propertyTypeFa } from '@/lib/propertyTypes'
import { formatPrice } from '@/lib/utils'

type Props = {
  property: PropertyItem | null
  onClose: () => void
}

export function PropertyDetailModal({ property, onClose }: Props) {
  return (
    <Modal open={!!property} onClose={onClose} title="جزئیات آگهی" size="lg">
      {property ? (
        <div className="space-y-4 text-right" dir="rtl">
          {property.main_image ? (
            <img
              src={property.main_image}
              alt=""
              className="h-48 w-full rounded-xl object-cover"
            />
          ) : (
            <div className="flex h-48 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 text-5xl">
              🏠
            </div>
          )}
          <div>
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary dark:bg-accent/15 dark:text-accent">
              {propertyDealTag(property)}
            </span>
            <h3 className="mt-2 text-lg font-bold text-gray-900 dark:text-gray-50">{propertyTitle(property)}</h3>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{property.address}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
              <p className="text-gray-500">قیمت</p>
              <p className="font-semibold text-primary dark:text-accent">{formatPrice(propertyDisplayPrice(property))}</p>
            </div>
            <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
              <p className="text-gray-500">متراژ</p>
              <p className="font-semibold">{property.area ?? '—'} متر</p>
            </div>
            <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
              <p className="text-gray-500">نوع</p>
              <p className="font-semibold">{propertyTypeFa(property.property_type)}</p>
            </div>
            <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
              <p className="text-gray-500">اتاق</p>
              <p className="font-semibold">{property.rooms ?? '—'}</p>
            </div>
          </div>
          {(property.parking || property.elevator || property.storage) && (
            <div className="flex flex-wrap gap-2">
              {property.parking ? <span className="rounded-full bg-gray-100 px-3 py-1 text-xs dark:bg-gray-900">پارکینگ</span> : null}
              {property.elevator ? <span className="rounded-full bg-gray-100 px-3 py-1 text-xs dark:bg-gray-900">آسانسور</span> : null}
              {property.storage ? <span className="rounded-full bg-gray-100 px-3 py-1 text-xs dark:bg-gray-900">انباری</span> : null}
            </div>
          )}
          {property.description ? (
            <p className="text-sm leading-relaxed text-gray-700 dark:text-gray-300">{property.description}</p>
          ) : null}
        </div>
      ) : null}
    </Modal>
  )
}
