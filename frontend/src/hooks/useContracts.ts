// filename: src/hooks/useContracts.ts
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import { useAuth } from './useAuth'

export type ContractStatus =
  | 'draft'
  | 'pending_signatures'
  | 'signed'
  | 'active'
  | 'terminated'
  | 'expired'

export type ContractItem = {
  id: string
  contract_number: string
  /** نوع قرارداد (در صورت پشتیبانی بک‌اند) */
  contract_kind?: string
  agent_id?: string
  agent_name?: string
  property_address: string
  property_area: number | null
  property_rooms: number | null
  deposit_amount: number
  rent_amount: number
  start_date: string
  end_date: string
  status: ContractStatus
  commission_amount: number
  tracking_code: string | null
  signed_at: string | null
  created_at: string
}

export function useContractsList() {
  const { isAuthenticated, isLoading: authLoading } = useAuth()

  return useQuery({
    queryKey: ['contracts'],
    queryFn: async () => {
      const { data } = await api.get<{ items: ContractItem[]; total: number }>('/contracts')
      return data
    },
    enabled: !authLoading && isAuthenticated,
  })
}
