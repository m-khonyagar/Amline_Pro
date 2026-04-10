import type { SigningVariantId } from '@/lib/contractWizardState'
import { cn } from '@/lib/utils'

type Props = {
  value: SigningVariantId
  onChange: (v: SigningVariantId) => void
}

const variants: Record<SigningVariantId, { title: string; description: string; icon: string }> = {
  v31: { title: 'IP-31', description: 'امضای مالک و مستاجر همزمان', icon: '👥' },
  v32: { title: 'IP-32', description: 'امضای مالک ابتدا، سپس مستاجر', icon: '۱→۲' },
  v33: { title: 'IP-33', description: 'امضای مستاجر ابتدا، سپس مالک', icon: '۲→۱' },
  v45: { title: 'IP-45', description: 'امضا با تأیید کارشناس', icon: '⚖️' },
}

export function SigningVariantStep({ value, onChange }: Props) {
  return (
    <div className="space-y-4" dir="rtl">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-50">روش امضای قرارداد</h3>
        <p className="mt-1 text-sm text-gray-500">طبق فریم‌های ۳۱، ۳۲، ۳۳ و ۴۵</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(Object.keys(variants) as SigningVariantId[]).map((key) => {
          const v = variants[key]
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              className={cn(
                'rounded-2xl border-2 p-4 text-center transition',
                value === key
                  ? 'border-primary bg-primary/5 dark:border-accent dark:bg-accent/10'
                  : 'border-gray-200 dark:border-gray-700'
              )}
            >
              <div className="mb-2 text-2xl" aria-hidden>
                {v.icon}
              </div>
              <div className="font-semibold text-gray-900 dark:text-gray-100">{v.title}</div>
              <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">{v.description}</div>
            </button>
          )
        })}
      </div>

      <p className="text-center text-xs text-gray-500">
        انتخاب شما ذخیره می‌شود؛ جزئیات امضای الکترونیک در نسخه‌های بعدی سامانه فعال می‌شود.
      </p>
    </div>
  )
}
