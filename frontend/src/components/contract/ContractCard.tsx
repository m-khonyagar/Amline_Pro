// filename: src/components/contract/ContractCard.tsx
import { Link } from 'react-router-dom'
import { Card, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { cn, formatDateJalali, formatPrice } from '@/lib/utils'
import type { ContractItem } from '@/hooks/useContracts'

const kindLabels: Record<string, string> = {
  rent: 'اجاره',
  sale: 'فروش',
  exchange: 'معاوضه',
  construction: 'ساخت',
  pre_sale: 'پیش‌فروش',
  lease_to_own: 'اجاره به شرط تملیک',
}

const statusLabels: Record<string, string> = {
  draft: 'پیش‌نویس',
  pending_signatures: 'در انتظار امضا',
  signed: 'امضا شده',
  active: 'فعال',
  terminated: 'فسخ شده',
  expired: 'منقضی',
}

function parseDate(s: string) {
  return new Date(s)
}

export function ContractCard({
  contract,
  onDetails,
  onSign,
  signing,
}: {
  contract: ContractItem
  onDetails?: (c: ContractItem) => void
  onSign?: (c: ContractItem) => void
  signing?: boolean
}) {
  const label = statusLabels[contract.status] ?? contract.status
  const canSign = contract.status === 'draft' || contract.status === 'pending_signatures'

  return (
    <Card>
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="space-y-2 text-right">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-base">{contract.contract_number}</CardTitle>
            {contract.contract_kind ? (
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700 dark:bg-gray-800 dark:text-gray-200">
                {kindLabels[contract.contract_kind] ?? contract.contract_kind}
              </span>
            ) : null}
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs font-medium',
                contract.status === 'active' && 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200',
                contract.status === 'draft' && 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200',
                contract.status === 'pending_signatures' &&
                  'bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-100',
                (contract.status === 'terminated' || contract.status === 'expired') &&
                  'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-100'
              )}
            >
              {label}
            </span>
          </div>
          <p className="text-sm text-gray-700 dark:text-gray-200">{contract.property_address}</p>
          {contract.agent_id && contract.agent_name ? (
            <p className="text-sm text-gray-600 dark:text-gray-400">
              مشاور:{' '}
              <Link
                to={`/agent/${contract.agent_id}`}
                className="font-medium text-primary underline-offset-2 hover:underline dark:text-accent"
              >
                {contract.agent_name}
              </Link>
            </p>
          ) : null}
          <div className="grid gap-2 text-xs text-gray-600 dark:text-gray-300 sm:grid-cols-2">
            <p>شروع: {formatDateJalali(parseDate(contract.start_date))}</p>
            <p>پایان: {formatDateJalali(parseDate(contract.end_date))}</p>
            <p>اجاره: {formatPrice(contract.rent_amount)}</p>
            <p>رهن: {formatPrice(contract.deposit_amount)}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:items-end">
          <Button type="button" variant="outline" onClick={() => onDetails?.(contract)}>
            جزئیات
          </Button>
          {onSign && canSign && (
            <Button type="button" variant="secondary" loading={signing} onClick={() => onSign(contract)}>
              امضای قرارداد
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}
