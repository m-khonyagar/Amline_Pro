import type { Meta, StoryObj } from '@storybook/react'
import { ContractCard } from '@/components/contract/ContractCard'
import type { ContractItem } from '@/hooks/useContracts'

const sample: ContractItem = {
  id: '1',
  contract_number: 'AML-90000001',
  property_address: 'تهران، نمونه‌آباد، پلاک ۵',
  property_area: 90,
  property_rooms: 2,
  deposit_amount: 100_000_000,
  rent_amount: 50_000_000,
  start_date: '2025-01-01',
  end_date: '2026-01-01',
  status: 'pending_signatures',
  commission_amount: 5_000_000,
  tracking_code: 'TRK-X',
  signed_at: null,
  created_at: '2025-01-01T08:00:00Z',
}

const meta = {
  title: 'Contract/ContractCard',
  component: ContractCard,
  args: {
    contract: sample,
    signing: false,
  },
} satisfies Meta<typeof ContractCard>

export default meta
type Story = StoryObj<typeof meta>

export const PendingSign: Story = {}

export const Active: Story = {
  args: {
    contract: { ...sample, id: '2', status: 'active' },
  },
}
