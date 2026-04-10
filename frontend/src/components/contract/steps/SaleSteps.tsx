// filename: src/components/contract/steps/SaleSteps.tsx
import type { ContractWizardState } from '@/lib/contractWizardState'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-right text-sm text-gray-900 shadow-sm outline-none ring-primary/30 focus:ring-2 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100'

export type StepFieldSetter = <K extends keyof ContractWizardState>(
  key: K,
  value: ContractWizardState[K]
) => void

type Props = {
  state: ContractWizardState
  set: StepFieldSetter
}

export function SalePaymentStep({ state, set }: Props) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <label className="block space-y-1.5 text-right">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">مبلغ کل (ریال)</span>
        <input
          type="text"
          inputMode="numeric"
          className={inputClass}
          value={state.saleTotalPrice}
          onChange={(e) => set('saleTotalPrice', e.target.value)}
          placeholder="مبلغ توافقی"
        />
      </label>
      <label className="block space-y-1.5 text-right">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">بیعانه (ریال)</span>
        <input
          type="text"
          inputMode="numeric"
          className={inputClass}
          value={state.saleDeposit}
          onChange={(e) => set('saleDeposit', e.target.value)}
        />
      </label>
      <label className="block space-y-1.5 text-right md:col-span-2">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">نحوه پرداخت باقیمانده</span>
        <select
          className={inputClass}
          value={state.paymentMethod}
          onChange={(e) =>
            set('paymentMethod', e.target.value as ContractWizardState['paymentMethod'])
          }
        >
          <option value="">انتخاب کنید</option>
          <option value="cash">نقدی</option>
          <option value="installment">قسطی</option>
          <option value="bank">تسهیلات بانکی</option>
        </select>
      </label>
      {state.paymentMethod === 'installment' ? (
        <label className="block space-y-1.5 text-right md:col-span-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-200">تعداد اقساط</span>
          <input
            type="text"
            inputMode="numeric"
            className={inputClass}
            value={state.installmentCount}
            onChange={(e) => set('installmentCount', e.target.value.replace(/\D/g, ''))}
          />
        </label>
      ) : null}
    </div>
  )
}
