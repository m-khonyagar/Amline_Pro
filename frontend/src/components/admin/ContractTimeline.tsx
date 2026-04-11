// filename: src/components/admin/ContractTimeline.tsx
import { CheckCircleIcon, ClockIcon } from '@heroicons/react/24/outline'

export interface TimelineStage {
  stage: string
  completed: boolean
  date: string | null
  duration_days: number | null
}

type Props = {
  timeline: TimelineStage[]
  currentStage: string
}

export function ContractTimeline({ timeline, currentStage }: Props) {
  const getStageStatus = (completed: boolean, isCurrent: boolean) => {
    if (completed) return 'completed'
    if (isCurrent) return 'current'
    return 'pending'
  }

  return (
    <div className="space-y-4" dir="rtl">
      <h3 className="mb-4 text-lg font-semibold text-gray-900 dark:text-gray-50">وضعیت قرارداد در یک نگاه</h3>

      <div className="relative">
        <div className="absolute bottom-0 right-4 top-0 w-0.5 bg-gray-200 dark:bg-gray-700" aria-hidden />

        {timeline.map((stage, idx) => {
          const status = getStageStatus(stage.completed, stage.stage === currentStage)

          return (
            <div key={`${stage.stage}-${idx}`} className="relative flex items-start gap-4 pb-6">
              <div className="relative z-10 shrink-0">
                {status === 'completed' ? (
                  <CheckCircleIcon className="h-6 w-6 text-green-500" aria-hidden />
                ) : status === 'current' ? (
                  <div
                    className="h-6 w-6 animate-pulse rounded-full bg-primary ring-2 ring-primary/30 dark:bg-accent dark:ring-accent/40"
                    aria-hidden
                  />
                ) : (
                  <ClockIcon className="h-6 w-6 text-gray-400" aria-hidden />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4
                    className={`font-medium ${
                      status === 'completed'
                        ? 'text-green-600 dark:text-green-400'
                        : status === 'current'
                          ? 'text-primary dark:text-accent'
                          : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {stage.stage}
                  </h4>
                  {stage.date && (
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {new Date(stage.date).toLocaleDateString('fa-IR')}
                    </span>
                  )}
                </div>

                {stage.duration_days !== null && stage.duration_days !== undefined && (
                  <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
                    مدت زمان: {stage.duration_days} روز
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
