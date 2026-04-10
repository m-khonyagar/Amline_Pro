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
