// filename: src/pages/ReportsPage.tsx
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'
import { downloadBlob } from '@/lib/downloadBlob'

type Summary = {
  total_contracts?: number
  total_commission?: number
  new_users?: number
  avg_agent_score?: number
}

function normalizeSummary(data: unknown): Summary | null {
  if (!data || typeof data !== 'object') return null
  return data as Summary
}

export function ReportsPage() {
  const { showToast } = useToast()
  const [reportType, setReportType] = useState('contracts')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [format, setFormat] = useState<'excel' | 'pdf'>('excel')
  const [exporting, setExporting] = useState(false)

  const { data: summary } = useQuery({
    queryKey: ['reports-summary', startDate, endDate],
    queryFn: async () => {
      const { data } = await api.get<unknown>('/admin/reports/summary', {
        params: { start_date: startDate, end_date: endDate },
      })
      return normalizeSummary(data)
    },
    enabled: !!startDate && !!endDate,
  })

  const handleExport = async () => {
    if (!startDate || !endDate) {
      showToast('بازهٔ تاریخ را کامل کنید', 'error')
      return
    }
    setExporting(true)
    try {
      const res = await api.get('/admin/reports/export', {
        params: { type: reportType, start_date: startDate, end_date: endDate, format },
        responseType: 'blob',
      })
      const blob = res.data as Blob
      const ext = format === 'excel' ? 'xlsx' : 'pdf'
      if (blob.size < 4) {
        const text = await blob.text()
        showToast(text || 'پاسخ خالی از سرور', 'error')
        return
      }
      downloadBlob(blob, `report_${reportType}_${startDate}_${endDate}.${ext}`)
      showToast('فایل آماده شد', 'success')
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.data instanceof Blob) {
        try {
          const t = await e.response.data.text()
          showToast(t || 'خطا در خروجی', 'error')
        } catch {
          showToast('خطا در خروجی گزارش', 'error')
        }
      } else {
        showToast('خطا در خروجی گزارش', 'error')
      }
    } finally {
      setExporting(false)
    }
  }

  const inputClass =
    'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900'

  return (
    <div className="space-y-6" dir="rtl">
      <div className="text-right">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-50">گزارشات پیشرفته</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">خلاصه و خروجی Excel / PDF (نیاز به دسترسی ادمین)</p>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-4">
          <label className="block text-right">
            <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">نوع گزارش</span>
            <select
              className={inputClass}
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
            >
              <option value="contracts">قراردادها</option>
              <option value="users">کاربران</option>
              <option value="financial">مالی</option>
              <option value="agencies">آژانس‌ها</option>
            </select>
          </label>
          <label className="block text-right">
            <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">از تاریخ</span>
            <input type="date" className={inputClass} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </label>
          <label className="block text-right">
            <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">تا تاریخ</span>
            <input type="date" className={inputClass} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </label>
          <label className="block text-right">
            <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">فرمت خروجی</span>
            <select
              className={inputClass}
              value={format}
              onChange={(e) => setFormat(e.target.value as 'excel' | 'pdf')}
            >
              <option value="excel">Excel</option>
              <option value="pdf">PDF</option>
            </select>
          </label>
        </div>

        <Button type="button" fullWidth loading={exporting} onClick={() => void handleExport()}>
          دانلود گزارش
        </Button>
      </div>

      {summary ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
            <p className="text-sm text-gray-500">تعداد قراردادها</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-gray-50">{summary.total_contracts ?? '—'}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
            <p className="text-sm text-gray-500">مبلغ کل کمیسیون</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-gray-50">
              {summary.total_commission != null ? `${summary.total_commission.toLocaleString('fa-IR')} ریال` : '—'}
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
            <p className="text-sm text-gray-500">کاربران جدید</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-gray-50">{summary.new_users ?? '—'}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
            <p className="text-sm text-gray-500">میانگین امتیاز مشاوران</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-gray-50">
              {summary.avg_agent_score != null ? `${summary.avg_agent_score}/۱۰۰` : '—'}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}
