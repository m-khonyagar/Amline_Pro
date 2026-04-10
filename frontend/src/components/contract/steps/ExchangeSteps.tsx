// filename: src/components/contract/steps/ExchangeSteps.tsx
import type { ContractWizardState } from '@/lib/contractWizardState'
import type { StepFieldSetter } from './SaleSteps'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-right text-sm text-gray-900 shadow-sm outline-none ring-primary/30 focus:ring-2 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100'

type Props = {
  state: ContractWizardState
  set: StepFieldSetter
}

/** ملک دوم و مبلغ تفاوت (معاوضه) */
export function ExchangeSecondPropertyStep({ state, set }: Props) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <label className="block space-y-1.5 text-right md:col-span-2">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">آدرس ملک دوم</span>
        <textarea
          className={`${inputClass} min-h-[88px]`}
          value={state.secondPropertyAddress}
          onChange={(e) => set('secondPropertyAddress', e.target.value)}
          placeholder="آدرس کامل ملک معاوضه‌شونده"
        />
      </label>
      <label className="block space-y-1.5 text-right">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">متراژ ملک دوم</span>
        <input
          className={inputClass}
          value={state.secondPropertyArea}
          onChange={(e) => set('secondPropertyArea', e.target.value)}
        />
      </label>
      <label className="block space-y-1.5 text-right">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">مبلغ تفاوت (ریال، در صورت وجود)</span>
        <input
          className={inputClass}
          inputMode="numeric"
          value={state.exchangeDifference}
          onChange={(e) => set('exchangeDifference', e.target.value)}
        />
      </label>
    </div>
  )
}
