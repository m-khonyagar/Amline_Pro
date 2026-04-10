// filename: src/components/market/ListingCard.tsx
import { Card } from '@/components/ui/Card'
import { cn, formatPrice } from '@/lib/utils'

export type ListingCardProps = {
  id: string
  title: string
  price: number
  area: number
  imageUrl?: string
  tag?: string
  onSelect?: (id: string) => void
}

export function ListingCard({ id, title, price, area, imageUrl, tag, onSelect }: ListingCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect?.(id)}
      aria-label={`مشاهده آگهی: ${title}`}
      className="w-full text-right transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <Card className="overflow-hidden p-0" padding={false}>
        <div
          className={cn(
            'relative h-40 w-full bg-gradient-to-br from-primary/20 to-accent/20',
            !imageUrl && 'flex items-center justify-center text-4xl'
          )}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={title}
              className="h-full w-full object-cover"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <span aria-hidden>🏠</span>
          )}
          {tag && (
            <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">
              {tag}
            </span>
          )}
        </div>
        <div className="space-y-2 p-4 text-right">
          <h3 className="line-clamp-2 font-semibold text-gray-900 dark:text-gray-100">{title}</h3>
          <p className="text-sm text-primary dark:text-accent">{formatPrice(price)}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{area} متر مربع</p>
        </div>
      </Card>
    </button>
  )
}
