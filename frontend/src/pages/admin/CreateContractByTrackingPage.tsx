// filename: src/pages/admin/CreateContractByTrackingPage.tsx
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'

type SearchResponse = {
  found: boolean
  contract: {
    id: string
    contract_number: string
    tracking_code: string | null
    property_address: string
    status: string
    rent_amount: number
    created_at: string | null
  }
}

type CreateResponse = {
  id: string
  contract: SearchResponse['contract']
}

export function CreateContractByTrackingPage() {
  const navigate = useNavigate()
  const [trackingCode, setTrackingCode] = useState('')
  const [contractType, setContractType] = useState('rent')
  const { showToast } = useToast()

  const searchMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.get<SearchResponse>('/admin/contracts/search-by-tracking', {
        params: { tracking_code: trackingCode.trim() },
      })
      return data
    },
    onSuccess: (data) => {
      const tc = data.contract.tracking_code ?? trackingCode.trim()
      showToast(`قرارداد با کد رهگیری ${tc} یافت شد`, 'success')
      navigate('/admin/contracts', { replace: false })
    },
    onError: (e) => {
      showToast(
        axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'قراردادی با این کد رهگیری یافت نشد',
        'error'
      )
    },
  })

  const createMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<CreateResponse>('/admin/contracts/create-with-tracking', {
        tracking_code: trackingCode.trim(),
        contract_type: contractType,
      })
      return data
    },
    onSuccess: () => {
      showToast('قرارداد با موفقیت ایجاد شد', 'success')
      navigate('/admin/contracts', { replace: false })
    },
    onError: (e) => {
      showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا') : 'ایجاد قرارداد انجام نشد', 'error')
    },
  })

  const inputClass =
    'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950'

  const disabled = !trackingCode.trim()

  return (
    <div className="mx-auto max-w-md space-y-4 p-4" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-50">ایجاد قرارداد با کد رهگیری</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          کد رهگیری را وارد کنید؛ در صورت نیاز قرارداد پیش‌نویس جدید بسازید.
        </p>
      </div>

      <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">کد رهگیری</span>
          <input
            type="text"
            value={trackingCode}
            onChange={(e) => setTrackingCode(e.target.value)}
            placeholder="مثال: 0253842325109"
            className={inputClass}
            dir="ltr"
            autoComplete="off"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">نوع قرارداد</span>
          <select
            value={contractType}
            onChange={(e) => setContractType(e.target.value)}
            className={inputClass}
          >
            <option value="rent">رهن و اجاره</option>
            <option value="sale">خرید و فروش</option>
            <option value="exchange">معاوضه</option>
          </select>
        </label>

        <div className="flex flex-col gap-3 pt-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            fullWidth
            disabled={disabled}
            loading={searchMutation.isPending}
            onClick={() => searchMutation.mutate()}
          >
            جستجو
          </Button>
          <Button
            type="button"
            fullWidth
            disabled={disabled}
            loading={createMutation.isPending}
            onClick={() => createMutation.mutate()}
          >
            ایجاد قرارداد
          </Button>
        </div>
      </div>
    </div>
  )
}
