import { useQuery } from '@tanstack/react-query'
import api from '../services/api'
import { useAuth } from './useAuth'
import type { ContractItem } from '../types/contract'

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
