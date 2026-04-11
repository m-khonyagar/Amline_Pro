// filename: src/components/contract/steps/PlatformRightsStep.tsx
import type { ContractWizardState } from '@/lib/contractWizardState'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-right text-sm text-gray-900 shadow-sm outline-none ring-primary/30 focus:ring-2 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100'

type SetFn = <K extends keyof ContractWizardState>(key: K, value: ContractWizardState[K]) => void

export function PlatformRightsStep({
  state,
  set,
  fieldErrors,
}: {
  state: ContractWizardState
  set: SetFn
  fieldErrors?: Record<string, string>
}) {
  const v = state

  return (
    <div className="space-y-6" dir="rtl">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">ماده ۹ — حقوق و تعهدات املاین</h3>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        سامانه املاین به‌عنوان بستر ثبت و پیگیری قرارداد عمل می‌کند؛ جزئیات حقوقی نهایی در متن امضاشده لحاظ می‌شود.
      </p>

      <label className="flex items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 rounded border-gray-300"
          checked={v.platform_rules_ack}
          onChange={(e) => set('platform_rules_ack', e.target.checked)}
        />
        <span className="text-sm text-gray-700 dark:text-gray-200">قوانین استفاده از سامانه و خدمات املاین را مطالعه کرده‌ام.</span>
      </label>
      {fieldErrors?.platform_rules_ack ? (
        <p className="text-xs text-red-600" role="alert">
          {fieldErrors.platform_rules_ack}
        </p>
      ) : null}

      <label className="flex items-start gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 rounded border-gray-300"
          checked={v.platform_data_usage_ack}
          onChange={(e) => set('platform_data_usage_ack', e.target.checked)}
        />
        <span className="text-sm text-gray-700 dark:text-gray-200">
          با پردازش داده‌های شخصی در چارچوب حریم خصوصی اعلام‌شده موافقم.
        </span>
      </label>
      {fieldErrors?.platform_data_usage_ack ? (
        <p className="text-xs text-red-600" role="alert">
          {fieldErrors.platform_data_usage_ack}
        </p>
      ) : null}

      <label className="block space-y-1 text-sm">
        <span>یادداشت تماس پشتیبانی (اختیاری)</span>
        <input
          type="text"
          className={inputClass}
          value={v.platform_support_note}
          onChange={(e) => set('platform_support_note', e.target.value)}
          placeholder="مثال: ساعت پاسخ‌گویی"
        />
      </label>
    </div>
  )
}
