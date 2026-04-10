// filename: src/components/ui/Skeleton.tsx
import { cn } from '@/lib/utils'

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('animate-pulse rounded-xl bg-gray-200 dark:bg-gray-800', className)}
      aria-hidden
    />
  )
}

export function PageSkeleton() {
  return (
    <div className="space-y-6 p-4" aria-busy="true" aria-live="polite" aria-label="در حال بارگذاری">
      <div className="space-y-3">
        <Skeleton className="h-8 w-2/3 max-w-md" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
      <Skeleton className="h-12 w-full max-w-xl" />
    </div>
  )
}
