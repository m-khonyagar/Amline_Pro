import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  DocumentTextIcon,
  BanknotesIcon,
  DocumentIcon,
  HomeIcon,
} from '@heroicons/react/24/outline'
import api from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/hooks/useToast'

type InquiryType = 'contract' | 'check' | 'document' | 'property'

interface InquiryResult {
  status: string
  message?: string
  data?: unknown
}

export function InquiriesPage() {
  const [activeTab, setActiveTab] = useState<InquiryType>('contract')
  const [inputValue, setInputValue] = useState('')
  const [result, setResult] = useState<InquiryResult | null>(null)
  const { showToast } = useToast()

  const tabs = [
    {
      id: 'contract' as const,
      label: 'استعلام قرارداد',
      icon: DocumentTextIcon,
      placeholder: 'شماره قرارداد را وارد کنید',
    },
    {
      id: 'check' as const,
      label: 'استعلام چک',
      icon: BanknotesIcon,
      placeholder: 'شماره چک را وارد کنید',
    },
    {
      id: 'document' as const,
      label: 'استعلام سند',
      icon: DocumentIcon,
      placeholder: 'شناسه سند را وارد کنید',
    },
    {
      id: 'property' as const,
      label: 'استعلام ملک',
      icon: HomeIcon,
      placeholder: 'شناسه ملک را وارد کنید',
    },
  ]

  const inquiryMutation = useMutation({
    mutationFn: async (value: string) => {
      const res = await api.get(`/inquiries/${activeTab}`, {
        params:
          activeTab === 'contract'
            ? { contract_number: value }
            : activeTab === 'check'
              ? { check_number: value }
              : activeTab === 'document'
                ? { document_id: value }
                : { property_id: value },
      })
      return res.data as InquiryResult
    },
    onSuccess: (data) => {
      setResult(data)
    },
    onError: () => {
      showToast('مشکلی در استعلام به وجود آمد', 'error')
      setResult(null)
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputValue.trim()) {
      showToast('لطفاً مقدار مورد نظر را وارد کنید', 'error')
      return
    }
    inquiryMutation.mutate(inputValue)
  }

  const currentTab = tabs.find((t) => t.id === activeTab)!

  return (
    <div className="mx-auto max-w-2xl p-4" dir="rtl">
      <h1 className="mb-2 text-center text-2xl font-bold">استعلام‌های املاین</h1>
      <p className="mb-8 text-center text-gray-500 dark:text-gray-400">
        استعلام قرارداد، چک، سند و ملک در یک جا
      </p>

      <div className="mb-6 flex flex-wrap gap-2 border-b border-gray-200 pb-2 dark:border-gray-700">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id)
              setResult(null)
              setInputValue('')
            }}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 transition ${
              activeTab === tab.id
                ? 'bg-primary text-white dark:bg-primary'
                : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
            }`}
          >
            <tab.icon className="h-5 w-5" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mb-8">
        <div className="flex gap-3">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={currentTab.placeholder}
            className="flex-1 rounded-lg border border-gray-300 p-3 focus:ring-2 focus:ring-primary dark:border-gray-600 dark:bg-gray-800"
            dir="ltr"
          />
          <Button type="submit" disabled={inquiryMutation.isPending}>
            {inquiryMutation.isPending ? 'در حال بررسی...' : 'استعلام'}
          </Button>
        </div>
      </form>

      {result && (
        <div className="rounded-lg bg-gray-50 p-6 dark:bg-gray-800">
          <h3 className="mb-4 text-lg font-semibold">نتیجه استعلام</h3>
          {result.status === 'not_found' ? (
            <div className="py-4 text-center text-red-500">
              {result.message || 'موردی یافت نشد'}
            </div>
          ) : (
            <pre className="whitespace-pre-wrap text-sm">{JSON.stringify(result, null, 2)}</pre>
          )}
        </div>
      )}
    </div>
  )
}
