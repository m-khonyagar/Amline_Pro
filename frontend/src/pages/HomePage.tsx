// filename: src/pages/HomePage.tsx
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import { StepCard } from '@/components/home/StepCard'
import { prefetchLoginPage, usePrefetchImportantRoutes } from '@/lib/prefetchRoutes'
import { SEO } from '@/utils/seo'

const steps = [
  {
    step: 1,
    title: 'ثبت‌نام و احراز هویت',
    description: 'با شماره موبایل وارد شوید و هویت شما در چند ثانیه تأیید می‌شود.',
    icon: '🔐',
  },
  {
    step: 2,
    title: 'ثبت اطلاعات ملک و طرفین',
    description: 'جزئیات ملک، مالک و مستاجر را در ویزارد چندمرحله‌ای وارد کنید.',
    icon: '🏠',
  },
  {
    step: 3,
    title: 'امضای الکترونیک و رهگیری',
    description: 'قرارداد به‌صورت امن امضا می‌شود و کد رهگیری دریافت می‌کنید.',
    icon: '✍️',
  },
  {
    step: 4,
    title: 'پشتیبانی و مشاوره',
    description: 'در تمام مسیر، مشاوران املاین در کنار شما هستند.',
    icon: '🤝',
  },
]

export function HomePage() {
  usePrefetchImportantRoutes()

  useEffect(() => {
    const t = window.setTimeout(() => prefetchLoginPage(), 4000)
    return () => clearTimeout(t)
  }, [])

  return (
    <div className="space-y-12">
      <SEO
        title="خانه"
        description="املاین؛ قرارداد اجاره شفاف، امن و قابل‌پیگیری. بازار املاک، قراردادهای هوشمند و پشتیبانی در یک تجربهٔ واحد."
        url="/"
      />
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-[#064a36] p-8 text-white shadow-lg md:p-12">
        <div className="mx-auto max-w-3xl text-right">
          <p className="text-sm font-medium text-white/80">پلتفرم رسمی قراردادهای اجاره</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight md:text-4xl">
            املاین؛ قرارداد اجاره شفاف، امن و قابل‌پیگیری
          </h1>
          <p className="mt-4 text-base leading-relaxed text-white/90">
            از ثبت نیاز تا امضای نهایی، فرآیند را در یک مسیر واحد مدیریت کنید. بازار املاک، قراردادهای
            هوشمند و پشتیبانی تخصصی در یک تجربهٔ واحد.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 justify-end">
            <Link to="/market" id="btnPromoAdvisorDemo">
              <Button variant="secondary" size="lg" className="shadow-md">
                مشاهده بازار
              </Button>
            </Link>
            <Link to="/advisor" id="btnPromoAdvisor">
              <Button
                variant="outline"
                size="lg"
                className="border-white/40 bg-white/10 text-white hover:bg-white/20"
              >
                ورود مشاوران املاک
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="text-right">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-50">چهار قدم تا قرارداد مطمئن</h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
            مطابق فرآیند طراحی‌شده در سند Design املاین
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {steps.map((s) => (
            <StepCard key={s.step} step={s.step} title={s.title} description={s.description} icon={s.icon} />
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardTitle>مشاور املاک هستید؟</CardTitle>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
            پنل اختصاصی، مدیریت سرنخ، آگهی و کمیسیون را از یک داشبورد ببینید.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 justify-end">
            <Link to="/advisor" className="text-sm font-medium text-primary underline dark:text-accent">
              رفتن به پنل مشاور
            </Link>
          </div>
        </Card>
        <Card>
          <CardTitle>به دنبال ملک هستید؟</CardTitle>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
            بازار املاین را ببینید یا نیاز خود را ثبت کنید تا مشاوران شما را همراهی کنند.
          </p>
          <div className="mt-4 flex flex-wrap gap-3 justify-end">
            <Link to="/market">
              <Button variant="primary" size="sm">
                بازار
              </Button>
            </Link>
            <Link to="/contracts">
              <Button variant="outline" size="sm">
                قراردادهای من
              </Button>
            </Link>
          </div>
        </Card>
      </section>
    </div>
  )
}
