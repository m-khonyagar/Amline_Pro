// filename: src/components/home/StepCard.tsx
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/utils'

export function StepCard({
  step,
  title,
  description,
  icon,
}: {
  step: number
  title: string
  description: string
  icon: string
}) {
  return (
    <Card className={cn('relative overflow-hidden')}>
      <div className="flex items-start gap-3 rtl:flex-row-reverse">
        <span
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-2xl text-primary dark:bg-accent/15 dark:text-accent"
          aria-hidden
        >
          {icon}
        </span>
        <div className="text-right">
          <p className="text-xs font-medium text-primary dark:text-accent">قدم {step}</p>
          <h3 className="mt-1 text-base font-semibold text-gray-900 dark:text-gray-100">{title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">{description}</p>
        </div>
      </div>
    </Card>
  )
}
