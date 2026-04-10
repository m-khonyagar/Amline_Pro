import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import type { PaymentInstallment } from '@/lib/contractWizardState'
import { cn } from '@/lib/utils'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-right text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100'

type Props = {
  branchType: 'simple' | 'multi'
  onBranchChange: (b: 'simple' | 'multi') => void
  installments: PaymentInstallment[]
  onInstallmentsChange: (rows: PaymentInstallment[]) => void
  children?: ReactNode
}

export function PaymentBranchStep({
  branchType,
  onBranchChange,
  installments,
  onInstallmentsChange,
  children,
}: Props) {
  const addRow = () => {
    onInstallmentsChange([...installments, { due_date: '', amount: 0, check_number: '' }])
  }

  const updateRow = (idx: number, patch: Partial<PaymentInstallment>) => {
    const next = installments.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    onInstallmentsChange(next)
  }

  const removeRow = (idx: number) => {
    if (installments.length <= 1) return
    onInstallmentsChange(installments.filter((_, i) => i !== idx))
  }

  return (
    <div className="space-y-4" dir="rtl">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-50">نحوه پرداخت</h3>
        <p className="mt-1 text-sm text-gray-500">پرداخت ساده یا چندمرحله‌ای (اقساط)</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => onBranchChange('simple')}
          className={cn(
            'flex-1 rounded-2xl border-2 p-4 text-center transition',
            branchType === 'simple'
              ? 'border-primary bg-primary/5 dark:border-accent dark:bg-accent/10'
              : 'border-gray-200 dark:border-gray-700'
          )}
        >
          <div className="font-semibold text-gray-900 dark:text-gray-100">پرداخت ساده</div>
          <div className="mt-1 text-xs text-gray-500">یک مرحله (رهن/اجاره یا کمیسیون)</div>
        </button>
        <button
          type="button"
          onClick={() => onBranchChange('multi')}
          className={cn(
            'flex-1 rounded-2xl border-2 p-4 text-center transition',
            branchType === 'multi'
              ? 'border-primary bg-primary/5 dark:border-accent dark:bg-accent/10'
              : 'border-gray-200 dark:border-gray-700'
          )}
        >
          <div className="font-semibold text-gray-900 dark:text-gray-100">پرداخت چندمرحله</div>
          <div className="mt-1 text-xs text-gray-500">اقساط با تاریخ و جزئیات چک</div>
        </button>
      </div>

      {branchType === 'multi' ? (
        <div className="mt-4 space-y-3">
          <h4 className="font-medium text-gray-800 dark:text-gray-200">مراحل پرداخت</h4>
          {installments.map((inst, idx) => (
            <div key={idx} className="space-y-2 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="date"
                  value={inst.due_date}
                  onChange={(e) => updateRow(idx, { due_date: e.target.value })}
                  className={inputClass}
                />
                <input
                  type="number"
                  min={0}
                  placeholder="مبلغ (ریال)"
                  value={inst.amount || ''}
                  onChange={(e) => updateRow(idx, { amount: Number(e.target.value) })}
                  className={inputClass}
                  dir="ltr"
                />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="شماره چک"
                  value={inst.check_number ?? ''}
                  onChange={(e) => updateRow(idx, { check_number: e.target.value })}
                  className={inputClass}
                  dir="ltr"
                />
                <label className="flex flex-col gap-1 text-sm text-gray-600 dark:text-gray-400">
                  <span>تصویر چک (اختیاری)</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="text-xs"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (!f) return
                      const r = new FileReader()
                      r.onload = () => {
                        updateRow(idx, { check_image_data_url: typeof r.result === 'string' ? r.result : undefined })
                      }
                      r.readAsDataURL(f)
                    }}
                  />
                </label>
              </div>
              {installments.length > 1 ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => removeRow(idx)}>
                  حذف این قسط
                </Button>
              ) : null}
            </div>
          ))}
          <Button type="button" variant="outline" fullWidth onClick={addRow}>
            + اضافه کردن قسط دیگر
          </Button>
        </div>
      ) : null}

      {children}
    </div>
  )
}
