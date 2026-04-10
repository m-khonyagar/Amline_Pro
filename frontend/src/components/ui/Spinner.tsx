// filename: src/components/ui/Spinner.tsx
import { cn } from '@/lib/utils'

export function Spinner({ className, size = 'md' }: { className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const s = size === 'sm' ? 'h-4 w-4 border-2' : size === 'lg' ? 'h-8 w-8 border-2' : 'h-5 w-5 border-2'
  return (
    <span
      className={cn(
        'inline-block animate-spin rounded-full border-primary border-t-transparent dark:border-accent dark:border-t-transparent',
        s,
        className
      )}
      aria-hidden
    />
  )
}
