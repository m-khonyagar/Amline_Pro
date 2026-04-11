// filename: src/pages/AdvisorDashboard.tsx
import { useEffect, useMemo, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import { AcademyPage } from '@/pages/consultant/AcademyPage'
import { CollaborationsPage } from '@/pages/consultant/CollaborationsPage'
import { CommissionWithdrawPage } from '@/pages/consultant/CommissionWithdrawPage'
import { TeamManagementPage } from '@/pages/consultant/TeamManagementPage'
import { VisitCalendarPage } from '@/pages/consultant/VisitCalendarPage'
import { STORAGE_ADVISOR_KEY } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'

type AdvisorReg = {
  completed: boolean
  step: number
  fullName: string
  nationalId: string
  mobile: string
  title: string
  bio: string
  docsNote: string
}

const defaultReg = (): AdvisorReg => ({
  completed: false,
  step: 1,
  fullName: '',
  nationalId: '',
  mobile: '',
  title: '',
  bio: '',
  docsNote: '',
})

function loadReg(): AdvisorReg {
  try {
    const raw = localStorage.getItem(STORAGE_ADVISOR_KEY)
    if (!raw) return defaultReg()
    return { ...defaultReg(), ...JSON.parse(raw) }
  } catch {
    return defaultReg()
  }
}

function saveReg(r: AdvisorReg) {
  localStorage.setItem(STORAGE_ADVISOR_KEY, JSON.stringify(r))
}

function validNationalId(s: string) {
  return /^\d{10}$/.test(s)
}

export function AdvisorDashboard() {
  const { section } = useParams()
  const { showToast } = useToast()
  const [reg, setReg] = useState<AdvisorReg>(() => loadReg())
  const [onboardingOpen, setOnboardingOpen] = useState(false)

  useEffect(() => {
    if (!reg.completed) setOnboardingOpen(true)
  }, [reg.completed])

  const active = section ?? 'dashboard'
  const validSections = [
    'dashboard',
    'leads',
    'listings',
    'team',
    'collaborations',
    'calendar',
    'commissions',
    'withdraw',
    'messages',
    'academy',
    'profile',
  ] as const

  if (!validSections.includes(active as (typeof validSections)[number])) {
    return <Navigate to="/advisor/dashboard" replace />
  }

  const update = (patch: Partial<AdvisorReg>) => {
    setReg((r) => {
      const n = { ...r, ...patch }
      saveReg(n)
      return n
    })
  }

  const onboardingNext = () => {
    if (reg.step === 2) {
      if (!reg.fullName.trim()) {
        showToast('نام کامل را وارد کنید', 'error')
        return
      }
      if (!validNationalId(reg.nationalId)) {
        showToast('کد ملی ۱۰ رقم معتبر وارد کنید', 'error')
        return
      }
      if (!/^09\d{9}$/.test(reg.mobile)) {
        showToast('شماره موبایل معتبر وارد کنید', 'error')
        return
      }
    }
    if (reg.step < 5) {
      update({ step: reg.step + 1 })
    }
  }

  const onboardingBack = () => {
    if (reg.step > 1) update({ step: reg.step - 1 })
  }

  const finishOnboarding = () => {
    update({ completed: true, step: 5 })
    setOnboardingOpen(false)
    showToast('پروفایل مشاور ثبت شد', 'success')
  }

  const body = useMemo(() => {
    switch (active) {
      case 'dashboard':
        return (
          <div className="grid gap-4 md:grid-cols-3">
            {['سرنخ جدید', 'بازدید امروز', 'کمیسیون ماه'].map((t) => (
              <Card key={t}>
                <p className="text-sm text-gray-500">{t}</p>
                <p className="mt-2 text-2xl font-bold text-primary dark:text-accent">—</p>
              </Card>
            ))}
          </div>
        )
      case 'leads':
        return <Card>لیست سرنخ‌ها (دمو)</Card>
      case 'listings':
        return <Card>آگهی‌های من (دمو)</Card>
      case 'team':
        return <TeamManagementPage />
      case 'collaborations':
        return <CollaborationsPage />
      case 'calendar':
        return <VisitCalendarPage />
      case 'commissions':
        return <Card>گزارش کمیسیون (دمو)</Card>
      case 'withdraw':
        return <CommissionWithdrawPage />
      case 'messages':
        return <Card>صندوق پیام‌ها (دمو)</Card>
      case 'academy':
        return <AcademyPage />
      case 'profile':
        return (
          <Card>
            <CardTitle className="text-right">پروفایل حرفه‌ای</CardTitle>
            <p className="mt-2 text-right text-sm text-gray-600 dark:text-gray-300">
              {reg.completed ? 'ثبت‌نام تکمیل شده است.' : 'لطفاً آنبوردینگ را کامل کنید.'}
            </p>
          </Card>
        )
      default:
        return <Card>بخش نامعتبر</Card>
    }
  }, [active, reg.completed])

  const input =
    'w-full rounded-xl border border-gray-200 px-3 py-2 text-right dark:border-gray-700 dark:bg-gray-950'

  return (
    <div className="space-y-6 text-right">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-50">پنل مشاور املاین</h1>
        {!reg.completed && (
          <Button type="button" size="sm" onClick={() => setOnboardingOpen(true)}>
            ادامه آنبوردینگ
          </Button>
        )}
      </div>
      {body}

      <Modal open={onboardingOpen} onClose={() => setOnboardingOpen(false)} title="آنبوردینگ مشاور" size="lg">
        <div className="space-y-4">
          <div className="flex justify-center gap-2">
            {[1, 2, 3, 4, 5].map((s) => (
              <span
                key={s}
                className={cn(
                  'h-2 w-8 rounded-full',
                  reg.step >= s ? 'bg-primary dark:bg-accent' : 'bg-gray-200 dark:bg-gray-800'
                )}
              />
            ))}
          </div>

          {reg.step === 1 && (
            <div className="space-y-2">
              <h3 className="text-lg font-semibold">خوش آمدید</h3>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                به پنل مشاوران املاین خوش آمدید. در چند قدم کوتاه پروفایل خود را تکمیل کنید.
              </p>
            </div>
          )}

          {reg.step === 2 && (
            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-1">
                <span className="text-sm">نام و نام خانوادگی</span>
                <input className={input} value={reg.fullName} onChange={(e) => update({ fullName: e.target.value })} />
              </label>
              <label className="space-y-1">
                <span className="text-sm">کد ملی</span>
                <input
                  className={input}
                  dir="ltr"
                  value={reg.nationalId}
                  onChange={(e) => update({ nationalId: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                />
              </label>
              <label className="space-y-1 md:col-span-2">
                <span className="text-sm">موبایل</span>
                <input
                  className={input}
                  dir="ltr"
                  value={reg.mobile}
                  onChange={(e) => update({ mobile: e.target.value.replace(/\D/g, '').slice(0, 11) })}
                />
              </label>
            </div>
          )}

          {reg.step === 3 && (
            <div className="space-y-3">
              <label className="space-y-1">
                <span className="text-sm">عنوان شغلی</span>
                <input className={input} value={reg.title} onChange={(e) => update({ title: e.target.value })} />
              </label>
              <label className="space-y-1">
                <span className="text-sm">درباره شما</span>
                <textarea
                  className={cn(input, 'min-h-[120px]')}
                  value={reg.bio}
                  onChange={(e) => update({ bio: e.target.value })}
                />
              </label>
            </div>
          )}

          {reg.step === 4 && (
            <div className="space-y-2">
              <h3 className="font-semibold">بارگذاری مدارک</h3>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                در نسخهٔ متصل به بک‌اند، اینجا آپلود فایل فعال می‌شود.
              </p>
              <label className="space-y-1">
                <span className="text-sm">یادداشت مدارک</span>
                <textarea
                  className={cn(input, 'min-h-[80px]')}
                  value={reg.docsNote}
                  onChange={(e) => update({ docsNote: e.target.value })}
                />
              </label>
            </div>
          )}

          {reg.step === 5 && (
            <div className="space-y-2">
              <h3 className="font-semibold">تأیید نهایی</h3>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                اطلاعات شما ثبت شد. با تأیید، به پنل دسترسی کامل خواهید داشت.
              </p>
            </div>
          )}

          <div className="flex flex-wrap justify-between gap-2">
            <Button type="button" variant="outline" onClick={onboardingBack} disabled={reg.step === 1}>
              قبلی
            </Button>
            <div className="flex gap-2">
              {reg.step < 5 ? (
                <Button type="button" onClick={onboardingNext}>
                  بعدی
                </Button>
              ) : (
                <Button type="button" onClick={finishOnboarding}>
                  تأیید و ورود به پنل
                </Button>
              )}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
