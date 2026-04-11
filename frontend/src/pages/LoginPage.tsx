// filename: src/pages/LoginPage.tsx
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { safeNextPath } from '@/components/auth/RequireAdmin'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { toPersianDigits } from '@/lib/persian'

const OTP_SECONDS = 120

function validMobile(m: string) {
  return /^09\d{9}$/.test(m)
}

export function LoginPage() {
  const { sendOTP, verifyOTP, isAuthenticated, isLoading } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const afterLoginPath = useMemo(() => safeNextPath(searchParams.get('next')), [searchParams])
  const [mobile, setMobile] = useState('')
  const [step, setStep] = useState<1 | 2>(1)
  const [otp, setOtp] = useState('')
  const [countdown, setCountdown] = useState(OTP_SECONDS)
  const [sending, setSending] = useState(false)
  const [verifying, setVerifying] = useState(false)

  useEffect(() => {
    if (isAuthenticated && !isLoading) navigate(afterLoginPath ?? '/', { replace: true })
  }, [isAuthenticated, isLoading, navigate, afterLoginPath])

  useEffect(() => {
    if (step !== 2) return
    if (countdown <= 0) return
    const t = window.setInterval(() => setCountdown((c) => c - 1), 1000)
    return () => window.clearInterval(t)
  }, [step, countdown])

  const handleSend = async () => {
    if (!validMobile(mobile)) {
      showToast('شماره موبایل معتبر وارد کنید (۱۱ رقم، شروع با ۰۹)', 'error')
      return
    }
    setSending(true)
    try {
      await sendOTP(mobile)
      setStep(2)
      setCountdown(OTP_SECONDS)
      setOtp('')
      showToast('کد تأیید ارسال شد', 'success')
    } catch {
      showToast('ارسال کد با خطا مواجه شد', 'error')
    } finally {
      setSending(false)
    }
  }

  const handleVerify = async () => {
    if (otp.length !== 6) {
      showToast('کد ۶ رقمی را کامل وارد کنید', 'error')
      return
    }
    setVerifying(true)
    try {
      await verifyOTP(mobile, otp)
      showToast('ورود موفق', 'success')
      navigate(afterLoginPath ?? '/', { replace: true })
    } catch {
      showToast('کد نامعتبر است', 'error')
    } finally {
      setVerifying(false)
    }
  }

  const resend = async () => {
    if (countdown > 0) return
    await handleSend()
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-10">
      <Card>
        <CardTitle className="text-right">ورود با موبایل</CardTitle>
        <p className="mt-2 text-right text-sm text-gray-600 dark:text-gray-300">
          کد یک‌بارمصرف برای شمارهٔ شما ارسال می‌شود.
        </p>

        {step === 1 && (
          <div className="mt-6 space-y-4 text-right">
            <label className="block space-y-1">
              <span className="text-sm font-medium">شماره موبایل</span>
              <input
                dir="ltr"
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-left text-sm outline-none ring-primary/30 focus:ring-2 dark:border-gray-700 dark:bg-gray-950"
                placeholder="09123456789"
                inputMode="numeric"
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 11))}
              />
            </label>
            <Button type="button" className="w-full" loading={sending} onClick={handleSend}>
              ارسال کد
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 space-y-4 text-right">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              کد ارسال‌شده به <span dir="ltr">{toPersianDigits(mobile)}</span>
            </p>
            <div className="flex justify-center gap-2" dir="ltr">
              <input
                className="w-full rounded-xl border border-gray-200 px-3 py-3 text-center text-2xl tracking-[0.5em] outline-none ring-primary/30 focus:ring-2 dark:border-gray-700 dark:bg-gray-950"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                aria-label="کد OTP شش رقمی"
              />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600 dark:text-gray-300">
                {countdown > 0 ? (
                  <>
                    ارسال مجدد تا{' '}
                    <span dir="ltr" className="font-mono">
                      {toPersianDigits(String(countdown))}
                    </span>{' '}
                    ثانیه
                  </>
                ) : (
                  'می‌توانید دوباره درخواست دهید'
                )}
              </span>
              <button
                type="button"
                className="text-primary underline disabled:opacity-40 dark:text-accent"
                disabled={countdown > 0}
                onClick={resend}
              >
                ارسال مجدد OTP
              </button>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setStep(1)}>
                تغییر شماره
              </Button>
              <Button type="button" className="flex-1" loading={verifying} onClick={handleVerify}>
                تأیید
              </Button>
            </div>
          </div>
        )}
      </Card>
      <p className="mt-6 text-center text-sm">
        <Link to="/" className="text-primary underline dark:text-accent">
          بازگشت به خانه
        </Link>
      </p>
    </div>
  )
}
