// filename: src/components/contract/steps/ConstructionSteps.tsx
import type { ContractWizardState } from '@/lib/contractWizardState'
import type { StepFieldSetter } from './SaleSteps'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-right text-sm text-gray-900 shadow-sm outline-none ring-primary/30 focus:ring-2 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100'

type Props = {
  state: ContractWizardState
  set: StepFieldSetter
}

/** پیمانکار (قرارداد ساخت) — توضیح زمین در مرحلهٔ ملک */
export function ConstructionPartiesStep({ state, set }: Props) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <label className="block space-y-1.5 text-right">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">نام پیمانکار</span>
        <input className={inputClass} value={state.contractorName} onChange={(e) => set('contractorName', e.target.value)} />
      </label>
      <label className="block space-y-1.5 text-right">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">موبایل پیمانکار</span>
        <input
          dir="ltr"
          className={inputClass}
          value={state.contractorMobile}
          onChange={(e) => set('contractorMobile', e.target.value.replace(/\D/g, '').slice(0, 11))}
        />
      </label>
    </div>
  )
}

/** مبالغ ساخت (ساده‌شده) */
export function ConstructionPaymentStep({ state, set }: Props) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <label className="block space-y-1.5 text-right">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">مبلغ کل پیمان (ریال)</span>
        <input
          className={inputClass}
          inputMode="numeric"
          value={state.saleTotalPrice}
          onChange={(e) => set('saleTotalPrice', e.target.value)}
        />
      </label>
      <label className="block space-y-1.5 text-right">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">پیش‌پرداخت (ریال)</span>
        <input
          className={inputClass}
          inputMode="numeric"
          value={state.saleDeposit}
          onChange={(e) => set('saleDeposit', e.target.value)}
        />
      </label>
      <label className="block space-y-1.5 text-right md:col-span-2">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">نحوه پرداخت اقساط</span>
        <select
          className={inputClass}
          value={state.paymentMethod}
          onChange={(e) =>
            set('paymentMethod', e.target.value as ContractWizardState['paymentMethod'])
          }
        >
          <option value="">انتخاب کنید</option>
          <option value="cash">مرحله‌ای</option>
          <option value="installment">قسطی ثابت</option>
          <option value="bank">تهاتر با بانک</option>
        </select>
      </label>
    </div>
  )
}
