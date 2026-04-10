// filename: src/pages/PropertyPage.tsx
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { cn } from '@/lib/utils'

export function PropertyPage() {
  const [propertyType, setPropertyType] = useState('')
  const [deed, setDeed] = useState('')
  const [postal, setPostal] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const validate = () => {
    const e: Record<string, string> = {}
    if (!propertyType) e.propertyType = 'نوع ملک را انتخاب کنید'
    if (!deed) e.deed = 'نوع سند را انتخاب کنید'
    if (!/^\d{10}$/.test(postal)) e.postal = 'کد پستی باید ۱۰ رقم باشد'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    if (!validate()) return
  }

  const input = 'w-full rounded-xl border border-gray-200 px-3 py-2 text-right dark:border-gray-700 dark:bg-gray-950'

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="text-right">
        <h1 className="text-2xl font-bold">مشخصات ملک</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">اعتبارسنجی فیلدها مطابق فرم Design</p>
      </div>
      <Card>
        <CardTitle className="text-right">فرم اطلاعات</CardTitle>
        <form className="mt-4 space-y-4 text-right" onSubmit={submit}>
          <label className="block space-y-1">
            <span className="text-sm font-medium">نوع ملک</span>
            <select
              className={cn(input, errors.propertyType && 'border-red-500')}
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value)}
            >
              <option value="">انتخاب کنید</option>
              <option value="apartment">آپارتمان</option>
              <option value="villa">ویلا</option>
              <option value="office">اداری</option>
            </select>
            {errors.propertyType && <p className="text-xs text-red-600">{errors.propertyType}</p>}
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-medium">نوع سند</span>
            <select
              className={cn(input, errors.deed && 'border-red-500')}
              value={deed}
              onChange={(e) => setDeed(e.target.value)}
            >
              <option value="">انتخاب کنید</option>
              <option value="single">تک‌برگ</option>
              <option value="shared">مشاع</option>
            </select>
            {errors.deed && <p className="text-xs text-red-600">{errors.deed}</p>}
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-medium">کد پستی</span>
            <input
              className={cn(input, errors.postal && 'border-red-500')}
              dir="ltr"
              inputMode="numeric"
              value={postal}
              onChange={(e) => setPostal(e.target.value.replace(/\D/g, '').slice(0, 10))}
            />
            {errors.postal && <p className="text-xs text-red-600">{errors.postal}</p>}
          </label>

          <div className="flex justify-end">
            <Button type="submit">ذخیره</Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
