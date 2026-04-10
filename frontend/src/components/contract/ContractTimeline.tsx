// filename: src/components/contract/ContractTimeline.tsx
import { cn } from '@/lib/utils'

type Step = { key: string; label: string; done: boolean; current?: boolean }

export function ContractTimeline({ steps }: { steps: Step[] }) {
  return (
    <ol className="relative space-y-4 border-r-2 border-gray-200 pr-6 dark:border-gray-700" dir="rtl">
      {steps.map((s, i) => (
        <li key={s.key} className="relative">
          <span
            className={cn(
              'absolute -right-[9px] top-1.5 h-4 w-4 rounded-full border-2 bg-white dark:bg-gray-950',
              s.done ? 'border-primary bg-primary dark:border-accent dark:bg-accent' : 'border-gray-300',
              s.current && 'ring-2 ring-primary/40 dark:ring-accent/40'
            )}
          />
          <p
            className={cn(
              'text-sm font-medium',
              s.done ? 'text-primary dark:text-accent' : 'text-gray-600 dark:text-gray-300'
            )}
          >
            {s.label}
          </p>
          {i < steps.length - 1 && <div className="mt-3 h-px w-full bg-gray-100 dark:bg-gray-800" />}
        </li>
      ))}
    </ol>
  )
}
