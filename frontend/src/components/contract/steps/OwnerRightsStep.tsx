// filename: src/components/contract/steps/OwnerRightsStep.tsx
import type { ContractWizardState } from '@/lib/contractWizardState'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-right text-sm text-gray-900 shadow-sm outline-none ring-primary/30 focus:ring-2 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100'

type SetFn = <K extends keyof ContractWizardState>(key: K, value: ContractWizardState[K]) => void

export function OwnerRightsStep({
  state,
  set,
}: {
  state: ContractWizardState
  set: SetFn
}) {
  const v = state

  return (
    <div className="space-y-6" dir="rtl">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">ماده ۷ — حقوق و تعهدات مالک</h3>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="block space-y-1 text-sm">
          <span>مهلت اطلاع بازدید / ورود به ملک (ساعت)</span>
          <input
            type="number"
            min={0}
            className={inputClass}
            value={v.owner_inspection_notice_hours}
            onChange={(e) => set('owner_inspection_notice_hours', Number(e.target.value) || 0)}
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span>مهلت رسیدگی به ایراد فوری (ساعت)</span>
          <input
            type="number"
            min={0}
            className={inputClass}
            value={v.owner_urgent_repair_deadline_hours}
            onChange={(e) => set('owner_urgent_repair_deadline_hours', Number(e.target.value) || 0)}
          />
        </label>
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 rounded border-gray-300"
          checked={v.owner_structural_maintenance_by_owner}
          onChange={(e) => set('owner_structural_maintenance_by_owner', e.target.checked)}
        />
        <span className="text-sm text-gray-700 dark:text-gray-200">
          تعمیرات اساسی و سازه‌ای بر عهده مالک است (مگر خلاف آن توافق شده باشد).
        </span>
      </label>

      <label className="block space-y-1 text-sm">
        <span>یادداشت انشعابات و هزینه‌های مشترک (اختیاری)</span>
        <textarea
          rows={3}
          className={inputClass}
          value={v.owner_utilities_payment_note}
          onChange={(e) => set('owner_utilities_payment_note', e.target.value)}
          placeholder="مثال: سهم شارژ، آب، برق، گاز..."
        />
      </label>
    </div>
  )
}
