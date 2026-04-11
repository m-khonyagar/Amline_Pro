// filename: src/components/contract/steps/ContractReviewAllStep.tsx
import { formatRentArticlesForTermsNotes } from '@/lib/contractWizardState'
import type { ContractWizardState } from '@/lib/contractWizardState'
import { formatPrice } from '@/lib/utils'

type SetFn = <K extends keyof ContractWizardState>(key: K, value: ContractWizardState[K]) => void

function digits(s: string) {
  return Number(String(s).replace(/\D/g, '')) || 0
}

export function ContractReviewAllStep({
  state,
  set,
  fieldErrors,
}: {
  state: ContractWizardState
  set: SetFn
  fieldErrors?: Record<string, string>
}) {
  const summary = formatRentArticlesForTermsNotes(state)
  const rent = digits(state.rent)
  const deposit = digits(state.deposit)

  return (
    <div className="space-y-6 text-right" dir="rtl">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">مرور نهایی قرارداد</h3>
      <p className="text-sm text-gray-600 dark:text-gray-300">
        پیش از ثبت، خلاصهٔ اطلاعات اصلی و مواد ۶ تا ۹ را بررسی کنید.
      </p>

      <div className="rounded-xl border border-gray-200 bg-gray-50/80 p-4 text-sm dark:border-gray-800 dark:bg-gray-900/40">
        <ul className="space-y-2 text-gray-800 dark:text-gray-200">
          <li>
            <span className="text-gray-500">آدرس: </span>
            {state.propertyAddress || '—'}
          </li>
          <li dir="ltr" className="text-right">
            <span className="text-gray-500">رهن: </span>
            {formatPrice(deposit)} ریال
          </li>
          <li dir="ltr" className="text-right">
            <span className="text-gray-500">اجاره: </span>
            {formatPrice(rent)} ریال
          </li>
        </ul>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">خلاصهٔ مواد ۶ تا ۹ (ثبت در یادداشت قرارداد)</p>
        <pre className="max-h-48 overflow-auto rounded-xl border border-gray-200 bg-white p-3 text-xs leading-relaxed text-gray-700 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-300" dir="rtl">
          {summary}
        </pre>
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3 dark:border-amber-900/50 dark:bg-amber-950/30">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 rounded border-gray-300"
          checked={state.finalReviewAck}
          onChange={(e) => set('finalReviewAck', e.target.checked)}
        />
        <span className="text-sm text-gray-800 dark:text-gray-200">
          مطالب این قرارداد و مواد ۶ تا ۹ را مطالعه کرده و صحت اطلاعات واردشده را تأیید می‌کنم.
        </span>
      </label>
      {fieldErrors?.finalReviewAck ? (
        <p className="text-xs text-red-600" role="alert">
          {fieldErrors.finalReviewAck}
        </p>
      ) : null}
    </div>
  )
}
