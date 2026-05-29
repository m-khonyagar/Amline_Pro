// filename: src/components/layout/AdminSidebar.tsx
import {
  BanknotesIcon,
  BellAlertIcon,
  BookOpenIcon,
  BuildingOffice2Icon,
  ChartBarIcon,
  ClipboardDocumentListIcon,
  Cog6ToothIcon,
  DocumentMagnifyingGlassIcon,
  DocumentTextIcon,
  HeartIcon,
  HomeIcon,
  MegaphoneIcon,
  QrCodeIcon,
  ShieldCheckIcon,
  Squares2X2Icon,
  StarIcon,
  TicketIcon,
  UserCircleIcon,
  UserGroupIcon,
  WrenchScrewdriverIcon,
} from '@heroicons/react/24/outline'
import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'

type NavItem = { to: string; label: string; icon: ReactNode; end?: boolean }

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <p className="mb-1 mt-4 px-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400 first:mt-0 dark:text-gray-500">
      {children}
    </p>
  )
}

function NavItems({ items }: { items: NavItem[] }) {
  return (
    <>
      {items.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.end}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
              isActive
                ? 'bg-primary text-white dark:bg-accent dark:text-gray-900'
                : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-900'
            )
          }
        >
          <span className="inline-flex shrink-0 items-center justify-center" aria-hidden>
            {n.icon}
          </span>
          {n.label}
        </NavLink>
      ))}
    </>
  )
}

const overview: NavItem[] = [
  { to: '/admin', label: 'پیشخان', icon: <Squares2X2Icon className="h-4 w-4 shrink-0" aria-hidden />, end: true },
  { to: '/admin/analytics', label: 'تحلیل و آمار', icon: <ChartBarIcon className="h-4 w-4 shrink-0" aria-hidden /> },
]

const management: NavItem[] = [
  { to: '/admin/reports', label: 'گزارشات', icon: <ChartBarIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/users', label: 'مدیریت کاربران', icon: <UserGroupIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  {
    to: '/admin/contracts',
    label: 'مدیریت قراردادها',
    icon: <DocumentTextIcon className="h-4 w-4 shrink-0" aria-hidden />,
  },
  { to: '/admin/create-by-tracking', label: 'ایجاد با کد رهگیری', icon: <QrCodeIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  {
    to: '/admin/review',
    label: 'صف بررسی',
    icon: <ClipboardDocumentListIcon className="h-4 w-4 shrink-0" aria-hidden />,
  },
  {
    to: '/admin/audit',
    label: 'لاگ عملیات',
    icon: <DocumentMagnifyingGlassIcon className="h-4 w-4 shrink-0" aria-hidden />,
  },
]

const financeContent: NavItem[] = [
  { to: '/admin/finance', label: 'مدیریت مالی', icon: <BanknotesIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/withdrawals', label: 'تسویه حساب', icon: <BanknotesIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/agencies', label: 'آژانس‌ها', icon: <BuildingOffice2Icon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/properties', label: 'مدیریت املاک', icon: <BuildingOffice2Icon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/ratings', label: 'امتیازها', icon: <StarIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/support', label: 'پشتیبانی', icon: <TicketIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/blog', label: 'وبلاگ CMS', icon: <BookOpenIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/notifications', label: 'اعلان‌ها', icon: <BellAlertIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/settings', label: 'تنظیمات', icon: <Cog6ToothIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/system', label: 'سیستم و امنیت', icon: <ShieldCheckIcon className="h-4 w-4 shrink-0" aria-hidden /> },
]

const workspace: NavItem[] = [
  { to: '/admin/workspace/home', label: 'خانه', icon: <HomeIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/workspace/market', label: 'بازار', icon: <BuildingOffice2Icon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/workspace/contracts', label: 'قراردادها', icon: <DocumentTextIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/workspace/inquiries', label: 'استعلام‌ها', icon: <WrenchScrewdriverIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  {
    to: '/admin/workspace/commission-calculator',
    label: 'محاسبه کمیسیون',
    icon: <BanknotesIcon className="h-4 w-4 shrink-0" aria-hidden />,
  },
  { to: '/admin/workspace/need', label: 'ثبت نیاز', icon: <HeartIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/workspace/property', label: 'ملک', icon: <BuildingOffice2Icon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/workspace/listing', label: 'ثبت آگهی', icon: <MegaphoneIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/workspace/wallet', label: 'کیف پول', icon: <BanknotesIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/workspace/blog', label: 'وبلاگ', icon: <BookOpenIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/workspace/support', label: 'پشتیبانی', icon: <TicketIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  { to: '/admin/workspace/ratings', label: 'امتیازدهی', icon: <ChartBarIcon className="h-4 w-4 shrink-0" aria-hidden /> },
  {
    to: '/admin/workspace/my-properties',
    label: 'املاک من',
    icon: <BuildingOffice2Icon className="h-4 w-4 shrink-0" aria-hidden />,
  },
  { to: '/admin/workspace/account', label: 'حساب کاربری', icon: <UserCircleIcon className="h-4 w-4 shrink-0" aria-hidden /> },
]

const wizards: NavItem[] = [
  {
    to: '/admin/workspace/contracts/sale',
    label: 'ویزارد خرید و فروش',
    icon: <DocumentTextIcon className="h-4 w-4 shrink-0" aria-hidden />,
  },
  {
    to: '/admin/workspace/contracts/exchange',
    label: 'ویزارد معاوضه',
    icon: <DocumentTextIcon className="h-4 w-4 shrink-0" aria-hidden />,
  },
  {
    to: '/admin/workspace/contracts/construction',
    label: 'ویزارد ساخت',
    icon: <DocumentTextIcon className="h-4 w-4 shrink-0" aria-hidden />,
  },
]

export function AdminSidebar() {
  return (
    <nav className="flex max-h-[min(70vh,720px)] flex-col gap-0.5 overflow-y-auto pr-0.5" aria-label="منوی مدیریت">
      <SectionTitle>پیشخان</SectionTitle>
      <NavItems items={overview} />

      <SectionTitle>مدیریت</SectionTitle>
      <NavItems items={management} />

      <SectionTitle>مالی و محتوا</SectionTitle>
      <NavItems items={financeContent} />

      <SectionTitle>پلتفرم (همان سایت)</SectionTitle>
      <NavItems items={workspace} />

      <SectionTitle>ویزارد تخصصی</SectionTitle>
      <NavItems items={wizards} />

      <SectionTitle>سایر</SectionTitle>
      <NavLink
        to="/advisor"
        className={({ isActive }) =>
          cn(
            'flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
            isActive
              ? 'bg-primary text-white dark:bg-accent dark:text-gray-900'
              : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-900'
          )
        }
      >
        <Cog6ToothIcon className="h-4 w-4 shrink-0" aria-hidden />
        پنل مشاور
      </NavLink>
    </nav>
  )
}
