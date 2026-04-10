// filename: src/pages/SpecializedContractPages.tsx
import { Link } from 'react-router-dom'
import { ContractWizard } from '@/components/contract/ContractWizard'
import type { ContractKind } from '@/lib/contractWizardState'

function Shell({
  title,
  subtitle,
  kind,
}: {
  title: string
  subtitle: string
  kind: ContractKind
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="text-right">
        <Link to="/contracts" className="text-sm font-medium text-primary underline dark:text-accent">
          ← بازگشت به قراردادها
        </Link>
        <h1 className="mt-4 text-2xl font-bold text-gray-900 dark:text-gray-50">{title}</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{subtitle}</p>
      </div>
      <ContractWizard initialContractType={kind} />
    </div>
  )
}

export function SaleContractWizardPage() {
  return (
    <Shell
      title="قرارداد خرید و فروش"
      subtitle="ویزارد تخصصی خرید و فروش — مراحل و فیلدهای مرتبط با انتقال مالکیت"
      kind="sale"
    />
  )
}

export function ExchangeContractWizardPage() {
  return (
    <Shell
      title="قرارداد معاوضه"
      subtitle="دو طرف، دو ملک و ثبت مبلغ تفاوت در صورت نیاز"
      kind="exchange"
    />
  )
}

export function ConstructionContractWizardPage() {
  return (
    <Shell
      title="قرارداد ساخت"
      subtitle="مالک، پیمانکار، زمین و برنامهٔ زمانی و پرداخت"
      kind="construction"
    />
  )
}
