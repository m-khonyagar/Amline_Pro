// filename: src/pages/ListingPage.tsx
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'

export function ListingPage() {
  const { showToast } = useToast()
  const [step, setStep] = useState(1)
  const [deal, setDeal] = useState<'sell' | 'lease' | ''>('')
  const [area, setArea] = useState('')
  const [rooms, setRooms] = useState('')
  const [price, setPrice] = useState('')
  const [acceptRules, setAcceptRules] = useState(false)

  const next = () => setStep((s) => Math.min(4, s + 1))
  const prev = () => setStep((s) => Math.max(1, s - 1))

  const publish = () => {
    if (!acceptRules) {
      showToast('قوانین انتشار را بپذیرید', 'error')
      return
    }
    showToast('آگهی شما در صف انتشار است (دمو)', 'success')
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="text-right">
        <h1 className="text-2xl font-bold">ثبت آگهی</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">۴ مرحله تا انتشار</p>
      </div>

      <div className="flex justify-end gap-2 text-sm">
        {[1, 2, 3, 4].map((s) => (
          <span
            key={s}
            className={cn(
              'rounded-full px-3 py-1',
              step === s ? 'bg-primary text-white dark:bg-accent dark:text-gray-900' : 'bg-gray-100 dark:bg-gray-900'
            )}
          >
            {s}
          </span>
        ))}
      </div>

      <Card>
        {step === 1 && (
          <>
            <CardTitle className="text-right">نوع معامله</CardTitle>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setDeal('sell')}
                className={cn(
                  'rounded-2xl border p-4 text-right',
                  deal === 'sell' ? 'border-primary ring-2 ring-primary/30' : 'border-gray-200 dark:border-gray-800'
                )}
              >
                فروش
              </button>
              <button
                type="button"
                onClick={() => setDeal('lease')}
                className={cn(
                  'rounded-2xl border p-4 text-right',
                  deal === 'lease' ? 'border-primary ring-2 ring-primary/30' : 'border-gray-200 dark:border-gray-800'
                )}
              >
                اجاره
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <CardTitle className="text-right">مشخصات ملک</CardTitle>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <label className="text-right">
                <span className="text-sm">متراژ</span>
                <input
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                />
              </label>
              <label className="text-right">
                <span className="text-sm">خواب</span>
                <input
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
                  value={rooms}
                  onChange={(e) => setRooms(e.target.value)}
                />
              </label>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <CardTitle className="text-right">قیمت‌گذاری</CardTitle>
            <label className="mt-4 block text-right">
              <span className="text-sm">قیمت (ریال)</span>
              <input
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
                inputMode="numeric"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </label>
          </>
        )}

        {step === 4 && (
          <>
            <CardTitle className="text-right">تأیید و انتشار</CardTitle>
            <div
              id="lfRules"
              className="mt-4 rounded-xl border border-gray-200 p-4 text-sm leading-relaxed text-gray-700 dark:border-gray-800 dark:text-gray-200"
            >
              با انتشار آگهی، قوانین پلتفرم املاین را می‌پذیرید؛ شامل صحت اطلاعات، عدم تبلیغ خلاف واقع و رعایت
              مقررات کشور.
            </div>
            <label className="mt-4 flex items-start gap-3 text-right">
              <input type="checkbox" checked={acceptRules} onChange={(e) => setAcceptRules(e.target.checked)} />
              <span>قوانین انتشار را خوانده و می‌پذیرم.</span>
            </label>
          </>
        )}

        <div className="mt-6 flex justify-between gap-3">
          <Button type="button" variant="outline" disabled={step === 1} onClick={prev}>
            قبلی
          </Button>
          {step < 4 ? (
            <Button type="button" onClick={next}>
              بعدی
            </Button>
          ) : (
            <Button type="button" onClick={publish}>
              انتشار
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
