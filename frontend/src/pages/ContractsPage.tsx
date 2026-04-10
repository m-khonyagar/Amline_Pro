// filename: src/pages/ContractsPage.tsx
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { ContractCard } from '@/components/contract/ContractCard'
import { ContractWizard } from '@/components/contract/ContractWizard'
import { ContractTimeline } from '@/components/contract/ContractTimeline'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import type { ContractItem } from '@/hooks/useContracts'
import { useContractsList } from '@/hooks/useContracts'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

type Tab = 'list' | 'new'
type FilterChip = 'current' | 'completed' | 'cancelled'

const mockContracts: ContractItem[] = [
  {
    id: 'demo-1',
    contract_number: 'AML-10000001',
    contract_kind: 'rent',
    property_address: 'تهران، خیابان نمونه، پلاک ۱۲',
    property_area: 85,
    property_rooms: 2,
    deposit_amount: 500000000,
    rent_amount: 120000000,
    start_date: '2025-01-01',
    end_date: '2026-01-01',
    status: 'active',
    commission_amount: 50000000,
    tracking_code: 'TRK-001',
    signed_at: '2025-01-05T10:00:00Z',
    created_at: '2025-01-01T08:00:00Z',
    agent_id: 'demo-agent-1',
    agent_name: 'علی مشاور نمونه',
  },
  {
    id: 'demo-2',
    contract_number: 'AML-10000002',
    contract_kind: 'sale',
    property_address: 'اصفهان، محله نمونه',
    property_area: 110,
    property_rooms: 3,
    deposit_amount: 0,
    rent_amount: 95000000,
    start_date: '2024-06-01',
    end_date: '2025-06-01',
    status: 'expired',
    commission_amount: 40000000,
    tracking_code: null,
    signed_at: null,
    created_at: '2024-05-20T08:00:00Z',
    agent_id: 'demo-agent-1',
    agent_name: 'علی مشاور نمونه',
  },
  {
    id: 'demo-3',
    contract_number: 'AML-10000003',
    contract_kind: 'exchange',
    property_address: 'شیراز، بلوار نمونه',
    property_area: 70,
    property_rooms: 1,
    deposit_amount: 200000000,
    rent_amount: 0,
    start_date: '2025-03-01',
    end_date: '2026-03-01',
    status: 'terminated',
    commission_amount: 0,
    tracking_code: null,
    signed_at: null,
    created_at: '2025-02-15T08:00:00Z',
    agent_id: 'demo-agent-2',
    agent_name: 'مریم املاک',
  },
]

function matchesFilter(c: ContractItem, f: FilterChip) {
  if (f === 'current') {
    return ['draft', 'pending_signatures', 'signed', 'active'].includes(c.status)
  }
  if (f === 'completed') {
    return c.status === 'expired'
  }
  return c.status === 'terminated'
}

function matchesKindFilter(c: ContractItem, kind: string) {
  if (kind === 'all') return true
  const k = c.contract_kind ?? 'rent'
  return k === kind
}

function formatApiError(e: unknown): string {
  if (axios.isAxiosError(e)) {
    const d = e.response?.data as { detail?: unknown }
    if (typeof d?.detail === 'string') return d.detail
  }
  return 'خطا در امضا'
}

export function ContractsPage() {
  const { isAuthenticated } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const { data, isLoading } = useContractsList()
  const [tab, setTab] = useState<Tab>('list')
  const [filter, setFilter] = useState<FilterChip>('current')
  const [contractTypeFilter, setContractTypeFilter] = useState<string>('all')
  const [detail, setDetail] = useState<ContractItem | null>(null)
  const [signingId, setSigningId] = useState<string | null>(null)

  const items = useMemo(() => {
    const source =
      isAuthenticated && data?.items !== undefined ? data.items : mockContracts
    return source.filter((c) => matchesFilter(c, filter) && matchesKindFilter(c, contractTypeFilter))
  }, [contractTypeFilter, data, filter, isAuthenticated])

  const handleSign = async (c: ContractItem) => {
    try {
      setSigningId(c.id)
      await api.post(`/contracts/${c.id}/sign`, { confirm: true })
      await queryClient.invalidateQueries({ queryKey: ['contracts'] })
      showToast('امضا ثبت شد؛ وضعیت به‌روز شد', 'success')
    } catch (e) {
      showToast(formatApiError(e), 'error')
    } finally {
      setSigningId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 text-right md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold">قراردادها</h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
            {!isAuthenticated && 'دادهٔ نمایشی تا زمان ورود — پس از ورود لیست واقعی از سرور بارگذاری می‌شود'}
            {isAuthenticated && data?.items?.length === 0 && 'هنوز قراردادی ثبت نکرده‌اید.'}
          </p>
        </div>
        {!isAuthenticated && (
          <Link to="/login">
            <Button variant="primary" size="sm">
              ورود برای دیدن قراردادهای واقعی
            </Button>
          </Link>
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3 dark:border-gray-800">
        <button
          type="button"
          className={cn(
            'rounded-xl px-4 py-2 text-sm font-medium',
            tab === 'list' ? 'bg-primary text-white dark:bg-accent dark:text-gray-900' : 'text-gray-600'
          )}
          onClick={() => setTab('list')}
        >
          لیست قراردادها
        </button>
        <button
          type="button"
          className={cn(
            'rounded-xl px-4 py-2 text-sm font-medium',
            tab === 'new' ? 'bg-primary text-white dark:bg-accent dark:text-gray-900' : 'text-gray-600'
          )}
          onClick={() => setTab('new')}
        >
          قرارداد جدید
        </button>
      </div>

      {tab === 'list' && (
        <>
          <div className="flex flex-wrap gap-2 justify-end">
            {(
              [
                ['current', 'جاری'],
                ['completed', 'پایان‌یافته'],
                ['cancelled', 'فسخ‌شده'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-medium',
                  filter === id
                    ? 'bg-primary text-white dark:bg-accent dark:text-gray-900'
                    : 'bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-200'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 justify-end overflow-x-auto pb-1">
            {(
              [
                ['all', 'همه انواع'],
                ['rent', 'اجاره'],
                ['sale', 'فروش'],
                ['exchange', 'معاوضه'],
                ['construction', 'ساخت'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setContractTypeFilter(id)}
                className={cn(
                  'whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium',
                  contractTypeFilter === id
                    ? 'bg-primary text-white dark:bg-accent dark:text-gray-900'
                    : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {isLoading && isAuthenticated ? (
            <div className="flex justify-center py-12">
              <Spinner size="lg" />
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((c) => (
                <ContractCard
                  key={c.id}
                  contract={c}
                  onDetails={setDetail}
                  onSign={isAuthenticated ? handleSign : undefined}
                  signing={signingId === c.id}
                />
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'new' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2 justify-end text-sm">
            <span className="w-full text-right text-gray-600 dark:text-gray-400">شروع سریع با نوع تخصصی:</span>
            <Link
              to="/contracts/sale"
              className="rounded-full border border-gray-200 px-3 py-1.5 font-medium hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-900"
            >
              فروش
            </Link>
            <Link
              to="/contracts/exchange"
              className="rounded-full border border-gray-200 px-3 py-1.5 font-medium hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-900"
            >
              معاوضه
            </Link>
            <Link
              to="/contracts/construction"
              className="rounded-full border border-gray-200 px-3 py-1.5 font-medium hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-900"
            >
              ساخت
            </Link>
          </div>
          <ContractWizard
            figmaExtendedFlow={import.meta.env.VITE_FIGMA_RENT_WIZARD === '1'}
            onCreated={() => {
              setTab('list')
              setFilter('current')
            }}
          />
        </div>
      )}

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail ? `قرارداد ${detail.contract_number}` : ''}
        size="lg"
      >
        {detail && (
          <div className="space-y-4 text-right">
            <p className="text-sm text-gray-600 dark:text-gray-300">{detail.property_address}</p>
            <ContractTimeline
              steps={[
                { key: '1', label: 'ثبت پیش‌نویس', done: true },
                {
                  key: '2',
                  label: 'امضای طرفین',
                  done: detail.status !== 'draft',
                  current: detail.status === 'pending_signatures',
                },
                { key: '3', label: 'فعال‌سازی', done: detail.status === 'active', current: detail.status === 'signed' },
              ]}
            />
          </div>
        )}
      </Modal>
    </div>
  )
}
