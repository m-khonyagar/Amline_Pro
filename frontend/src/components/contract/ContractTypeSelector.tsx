// filename: src/components/contract/ContractTypeSelector.tsx
import type { ContractKind } from '@/lib/contractWizardState'
import { cn } from '@/lib/utils'

export type ContractType = Exclude<ContractKind, ''>

interface ContractTypeOption {
  id: ContractType
  title: string
  description: string
  emoji: string
  accent: string
}

const contractTypes: ContractTypeOption[] = [
  {
    id: 'rent',
    title: 'قرارداد اجاره',
    description: 'رهن و اجاره ملک مسکونی، تجاری یا اداری',
    emoji: '🏠',
    accent: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  },
  {
    id: 'sale',
    title: 'قرارداد خرید و فروش',
    description: 'انتقال قطعی مالکیت ملک',
    emoji: '🛒',
    accent: 'bg-green-500/15 text-green-700 dark:text-green-300',
  },
  {
    id: 'exchange',
    title: 'قرارداد معاوضه',
    description: 'مبادله ملک با ملک دیگر',
    emoji: '⇄',
    accent: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
  },
  {
    id: 'construction',
    title: 'قرارداد ساخت',
    description: 'ساخت‌وساز با مشارکت مالک و پیمانکار',
    emoji: '🔧',
    accent: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
  },
  {
    id: 'pre_sale',
    title: 'قرارداد پیش‌فروش',
    description: 'خرید ملک در حال ساخت',
    emoji: '📅',
    accent: 'bg-yellow-500/15 text-yellow-800 dark:text-yellow-200',
  },
  {
    id: 'lease_to_own',
    title: 'اجاره به شرط تملیک',
    description: 'اجاره با امکان خرید در پایان دوره',
    emoji: '🏢',
    accent: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
  },
]

/** مراحل تکمیلی مواد ۶ تا ۹ + مرور نهایی (فقط اجاره و اجاره به شرط تملیک) */
export const RENT_EXTENDED_STEP_TITLES = [
  'ماده ۶ — حقوق و تعهدات مستاجر',
  'ماده ۷ — حقوق و تعهدات مالک',
  'ماده ۸ — حقوق و تعهدات طرفین',
  'ماده ۹ — حقوق و تعهدات املاین',
  'مرور نهایی قرارداد',
] as const

/** برچسب‌های مراحل محتوا (بدون مرحلهٔ انتخاب نوع) — اجاره/اجاره به شرط تملیک: ۱۳ مرحله شامل مواد ۶–۹ */
export function getContentStepLabels(kind: ContractKind): string[] {
  switch (kind) {
    case 'sale':
      return [
        'نقش شما',
        'اطلاعات فروشنده',
        'اطلاعات خریدار',
        'مشخصات ملک',
        'مدت و تحویل',
        'مبلغ و نحوه پرداخت',
        'شاهدان',
        'امضا و کمیسیون',
      ]
    case 'exchange':
      return [
        'نقش شما',
        'اطلاعات طرف اول',
        'اطلاعات طرف دوم',
        'مشخصات ملک اول',
        'مشخصات ملک دوم / مبلغ تفاوت',
        'مدت و شرایط',
        'شاهدان',
        'امضا',
      ]
    case 'construction':
      return [
        'نقش شما',
        'اطلاعات مالک',
        'اطلاعات پیمانکار',
        'مشخصات زمین و پروژه',
        'برنامه زمانی',
        'مبلغ و نحوه پرداخت',
        'شاهدان',
        'امضا',
      ]
    case 'pre_sale':
      return [
        'نقش شما',
        'اطلاعات فروشنده',
        'اطلاعات خریدار',
        'مشخصات پروژه و واحد',
        'زمان تحویل',
        'مبلغ و نحوه پرداخت',
        'شاهدان',
        'امضا',
      ]
    case 'lease_to_own':
      return [
        'نقش شما',
        'اطلاعات موجر',
        'اطلاعات مستاجر',
        'مشخصات ملک',
        'مدت و اقساط',
        'شرایط خرید در پایان',
        'شاهدان',
        'امضا',
        ...RENT_EXTENDED_STEP_TITLES,
      ]
    case 'rent':
    default:
      return [
        'نقش شما',
        'اطلاعات مالک',
        'اطلاعات مستاجر',
        'مشخصات ملک',
        'مدت قرارداد',
        'شرایط مالی',
        'شاهدان',
        'امضا و کمیسیون',
        ...RENT_EXTENDED_STEP_TITLES,
      ]
  }
}

type Props = {
  selectedType: ContractKind
  onSelect: (type: ContractType) => void
}

export function ContractTypeSelector({ selectedType, onSelect }: Props) {
  return (
    <div className="space-y-4" dir="rtl">
      <h2 className="mb-2 text-xl font-bold text-gray-900 dark:text-gray-50">نوع قرارداد را انتخاب کنید</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {contractTypes.map((type) => {
          const isSelected = selectedType === type.id
          return (
            <button
              key={type.id}
              type="button"
              onClick={() => onSelect(type.id)}
              className={cn(
                'rounded-2xl border-2 p-4 text-right transition-all',
                isSelected
                  ? 'border-primary bg-primary/5 ring-2 ring-primary/25 dark:border-accent dark:bg-accent/10 dark:ring-accent/30'
                  : 'border-gray-200 hover:border-primary/40 dark:border-gray-700 dark:hover:border-accent/40'
              )}
            >
              <div className="flex items-start gap-3">
                <div className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl', type.accent)}>
                  <span aria-hidden>{type.emoji}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100">{type.title}</h3>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{type.description}</p>
                </div>
                {isSelected ? (
                  <span className="shrink-0 text-primary dark:text-accent" aria-hidden>
                    ✓
                  </span>
                ) : null}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
