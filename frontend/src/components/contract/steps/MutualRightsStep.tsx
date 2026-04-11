// filename: src/components/contract/steps/MutualRightsStep.tsx
import type { ContractWizardState } from '@/lib/contractWizardState'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-right text-sm text-gray-900 shadow-sm outline-none ring-primary/30 focus:ring-2 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100'

type SetFn = <K extends keyof ContractWizardState>(key: K, value: ContractWizardState[K]) => void

export function MutualRightsStep({
  state,
  set,
}: {
  state: ContractWizardState
  set: SetFn
}) {
  const v = state

  return (
    <div className="space-y-6" dir="rtl">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">ماده ۸ — حقوق و تعهدات طرفین</h3>

      <label className="block max-w-md space-y-1 text-sm">
        <span>مهلت ابلاغ کتبی (روز کاری)</span>
        <input
          type="number"
          min={1}
          className={inputClass}
          value={v.mutual_notice_days}
          onChange={(e) => set('mutual_notice_days', Number(e.target.value) || 1)}
        />
      </label>

      <label className="block max-w-md space-y-1 text-sm">
        <span>روش حل اختلاف اولیه</span>
        <select
          className={inputClass}
          value={v.mutual_dispute_resolution}
          onChange={(e) =>
            set('mutual_dispute_resolution', e.target.value as ContractWizardState['mutual_dispute_resolution'])
          }
        >
          <option value="mediation">میانجی‌گری</option>
          <option value="arbitration">داوری</option>
          <option value="court">مراجعه به مراجع قضایی</option>
        </select>
      </label>

      <label className="flex items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 rounded border-gray-300"
          checked={v.mutual_force_majeure_ack}
          onChange={(e) => set('mutual_force_majeure_ack', e.target.checked)}
        />
        <span className="text-sm text-gray-700 dark:text-gray-200">
          طرفین شرایط اضطراری و فورس‌ماژور را مطابق عرف و قوانین جاری می‌پذیرند.
        </span>
      </label>
    </div>
  )
}
