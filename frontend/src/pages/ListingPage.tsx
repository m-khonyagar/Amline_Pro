// filename: src/pages/ListingPage.tsx
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import api from '@/lib/api'
import { cn } from '@/lib/utils'

export function ListingPage() {
  const { isAuthenticated } = useAuth()
  const { showToast } = useToast()
  const [step, setStep] = useState(1)
  const [deal, setDeal] = useState<'sell' | 'lease' | ''>('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [propertyType, setPropertyType] = useState('apartment')
  const [area, setArea] = useState('')
  const [rooms, setRooms] = useState('')
  const [price, setPrice] = useState('')
  const [deposit, setDeposit] = useState('')
  const [description, setDescription] = useState('')
  const [acceptRules, setAcceptRules] = useState(false)

  const publishMutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        address: address.trim(),
        city: city.trim() || undefined,
        property_type: propertyType,
        area: Number(area),
        rooms: Number(rooms),
        description: description.trim() || undefined,
      }
      if (deal === 'sell') payload.sale_price = Number(price)
      if (deal === 'lease') {
        payload.rent_price = Number(price)
        if (deposit) payload.deposit_price = Number(deposit)
      }
      await api.post('/properties', payload)
    },
    onSuccess: () => {
      showToast('آگهی شما با موفقیت ثبت شد', 'success')
      setStep(1)
      setDeal('')
      setAddress('')
      setCity('')
      setArea('')
      setRooms('')
      setPrice('')
      setDeposit('')
      setDescription('')
      setAcceptRules(false)
    },
    onError: (e) => {
      showToast(axios.isAxiosError(e) ? String(e.response?.data?.detail ?? 'خطا در ثبت آگهی') : 'خطا', 'error')
    },
  })

  const next = () => {
    if (step === 1 && !deal) {
      showToast('نوع معامله را انتخاب کنید', 'error')
      return
    }
    if (step === 2 && (!address.trim() || !area)) {
      showToast('آدرس و متراژ الزامی است', 'error')
      return
    }
    if (step === 3 && !price) {
      showToast('قیمت را وارد کنید', 'error')
      return
    }
    setStep((s) => Math.min(4, s + 1))
  }

  const prev = () => setStep((s) => Math.max(1, s - 1))

  const publish = () => {
    if (!acceptRules) {
      showToast('قوانین انتشار را بپذیرید', 'error')
      return
    }
    publishMutation.mutate()
  }

  if (!isAuthenticated) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardTitle className="text-right">ثبت آگهی</CardTitle>
        <p className="mt-2 text-right text-sm text-gray-600 dark:text-gray-300">برای ثبت آگهی وارد حساب کاربری شوید.</p>
        <Link className="mt-4 inline-block text-primary underline dark:text-accent" to="/login">
          ورود
        </Link>
      </Card>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="text-right">
        <h1 className="text-2xl font-bold">ثبت آگهی</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">۴ مرحله تا انتشار در بازار املاین</p>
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
              {(['sell', 'lease'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDeal(d)}
                  className={cn(
                    'rounded-2xl border p-4 text-right',
                    deal === d ? 'border-primary ring-2 ring-primary/30' : 'border-gray-200 dark:border-gray-800'
                  )}
                >
                  {d === 'sell' ? 'فروش' : 'اجاره'}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <CardTitle className="text-right">مشخصات ملک</CardTitle>
            <div className="mt-4 grid gap-3">
              <label className="text-right">
                <span className="text-sm">آدرس</span>
                <input
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </label>
              <label className="text-right">
                <span className="text-sm">شهر</span>
                <input
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </label>
              <label className="text-right">
                <span className="text-sm">نوع ملک</span>
                <select
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                >
                  <option value="apartment">آپارتمان</option>
                  <option value="villa">ویلا</option>
                  <option value="land">زمین</option>
                  <option value="office">دفتر</option>
                  <option value="shop">مغازه</option>
                </select>
              </label>
              <div className="grid gap-3 md:grid-cols-2">
                <label className="text-right">
                  <span className="text-sm">متراژ</span>
                  <input
                    className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
                    inputMode="numeric"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                  />
                </label>
                <label className="text-right">
                  <span className="text-sm">خواب</span>
                  <input
                    className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
                    inputMode="numeric"
                    value={rooms}
                    onChange={(e) => setRooms(e.target.value)}
                  />
                </label>
              </div>
              <label className="text-right">
                <span className="text-sm">توضیحات</span>
                <textarea
                  className="mt-1 min-h-[80px] w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <CardTitle className="text-right">قیمت‌گذاری</CardTitle>
            <label className="mt-4 block text-right">
              <span className="text-sm">{deal === 'lease' ? 'اجاره ماهانه (ریال)' : 'قیمت فروش (ریال)'}</span>
              <input
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
                inputMode="numeric"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </label>
            {deal === 'lease' && (
              <label className="mt-3 block text-right">
                <span className="text-sm">ودیعه (ریال)</span>
                <input
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-950"
                  inputMode="numeric"
                  value={deposit}
                  onChange={(e) => setDeposit(e.target.value)}
                />
              </label>
            )}
          </>
        )}

        {step === 4 && (
          <>
            <CardTitle className="text-right">تأیید و انتشار</CardTitle>
            <div className="mt-4 rounded-xl border border-gray-200 p-4 text-sm leading-relaxed text-gray-700 dark:border-gray-800 dark:text-gray-200">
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
            <Button type="button" onClick={publish} loading={publishMutation.isPending}>
              انتشار
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
