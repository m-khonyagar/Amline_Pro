// filename: src/components/admin/PaginationBar.tsx
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

type Props = {
  page: number
  pages: number
  total: number
  onPageChange: (p: number) => void
  className?: string
}

export function PaginationBar({ page, pages, total, onPageChange, className }: Props) {
  if (pages <= 1) {
    return (
      <p className={cn('text-sm text-gray-500 dark:text-gray-400', className)}>
        مجموع {total} رکورد
      </p>
    )
  }
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-2', className)}>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        صفحه {page} از {pages} — مجموع {total} رکورد
      </p>
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          قبلی
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          بعدی
        </Button>
      </div>
    </div>
  )
}
