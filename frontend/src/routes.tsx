// filename: src/routes.tsx
import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { MainLayout } from '@/components/layout/MainLayout'
import { AdminLayout } from '@/components/layout/AdminLayout'
import { AdvisorLayout } from '@/components/layout/AdvisorLayout'
import { RequireAdmin } from '@/components/auth/RequireAdmin'
import { RequireAgent } from '@/components/auth/RequireAgent'
import { PageErrorBoundary } from '@/components/PageErrorBoundary'
import { PageSkeleton } from '@/components/ui/Skeleton'

const HomePage = lazy(() => import('@/pages/HomePage').then((m) => ({ default: m.HomePage })))
const MarketPage = lazy(() => import('@/pages/MarketPage').then((m) => ({ default: m.MarketPage })))
const ContractsPage = lazy(() => import('@/pages/ContractsPage').then((m) => ({ default: m.ContractsPage })))
const SaleContractWizardPage = lazy(() =>
  import('@/pages/SpecializedContractPages').then((m) => ({ default: m.SaleContractWizardPage }))
)
const ExchangeContractWizardPage = lazy(() =>
  import('@/pages/SpecializedContractPages').then((m) => ({ default: m.ExchangeContractWizardPage }))
)
const ConstructionContractWizardPage = lazy(() =>
  import('@/pages/SpecializedContractPages').then((m) => ({ default: m.ConstructionContractWizardPage }))
)
const NeedPage = lazy(() => import('@/pages/NeedPage').then((m) => ({ default: m.NeedPage })))
const PropertyPage = lazy(() => import('@/pages/PropertyPage').then((m) => ({ default: m.PropertyPage })))
const ListingPage = lazy(() => import('@/pages/ListingPage').then((m) => ({ default: m.ListingPage })))
const AccountPage = lazy(() => import('@/pages/AccountPage').then((m) => ({ default: m.AccountPage })))
const WalletPage = lazy(() => import('@/pages/WalletPage').then((m) => ({ default: m.WalletPage })))
const NotificationsPage = lazy(() =>
  import('@/pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
)
const BlogPage = lazy(() => import('@/pages/BlogPage').then((m) => ({ default: m.BlogPage })))
const SupportTicketsPage = lazy(() =>
  import('@/pages/SupportTicketsPage').then((m) => ({ default: m.SupportTicketsPage }))
)
const RatingPage = lazy(() => import('@/pages/RatingPage').then((m) => ({ default: m.RatingPage })))
const MyPropertiesPage = lazy(() =>
  import('@/pages/MyPropertiesPage').then((m) => ({ default: m.MyPropertiesPage }))
)
const LoginPage = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })))
const AdvisorDashboard = lazy(() =>
  import('@/pages/AdvisorDashboard').then((m) => ({ default: m.AdvisorDashboard }))
)
const AgentProfilePage = lazy(() => import('@/pages/AgentProfilePage').then((m) => ({ default: m.AgentProfilePage })))
const ReportsPage = lazy(() => import('@/pages/ReportsPage').then((m) => ({ default: m.ReportsPage })))
const AuditLogPage = lazy(() => import('@/pages/AuditLogPage').then((m) => ({ default: m.AuditLogPage })))
const AdminUsersPage = lazy(() => import('@/pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })))
const AdminContractsPage = lazy(() =>
  import('@/pages/admin/AdminContractsPage').then((m) => ({ default: m.AdminContractsPage }))
)
const ReviewQueuePage = lazy(() => import('@/pages/admin/ReviewQueuePage').then((m) => ({ default: m.ReviewQueuePage })))
const CreateContractByTrackingPage = lazy(() =>
  import('@/pages/admin/CreateContractByTrackingPage').then((m) => ({ default: m.CreateContractByTrackingPage }))
)
const AdminDashboardPage = lazy(() =>
  import('@/pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
)
const AdminFinancePage = lazy(() =>
  import('@/pages/admin/AdminFinancePage').then((m) => ({ default: m.AdminFinancePage }))
)
const AdminAgenciesPage = lazy(() =>
  import('@/pages/admin/AdminAgenciesPage').then((m) => ({ default: m.AdminAgenciesPage }))
)
const AdminPropertiesPage = lazy(() =>
  import('@/pages/admin/AdminPropertiesPage').then((m) => ({ default: m.AdminPropertiesPage }))
)
const AdminAnalyticsPage = lazy(() =>
  import('@/pages/admin/AdminAnalyticsPage').then((m) => ({ default: m.AdminAnalyticsPage }))
)
const AdminBlogPage = lazy(() => import('@/pages/admin/AdminBlogPage').then((m) => ({ default: m.AdminBlogPage })))
const AdminSettingsPage = lazy(() =>
  import('@/pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
)
const AdminWithdrawalsPage = lazy(() =>
  import('@/pages/admin/AdminWithdrawalsPage').then((m) => ({ default: m.AdminWithdrawalsPage }))
)
const AdminRatingsPage = lazy(() =>
  import('@/pages/admin/AdminRatingsPage').then((m) => ({ default: m.AdminRatingsPage }))
)
const AdminSupportPage = lazy(() =>
  import('@/pages/admin/AdminSupportPage').then((m) => ({ default: m.AdminSupportPage }))
)
const AdminNotificationsPage = lazy(() =>
  import('@/pages/admin/AdminNotificationsPage').then((m) => ({ default: m.AdminNotificationsPage }))
)
const AdminSystemPage = lazy(() =>
  import('@/pages/admin/AdminSystemPage').then((m) => ({ default: m.AdminSystemPage }))
)
const InquiriesPage = lazy(() => import('@/pages/InquiriesPage').then((m) => ({ default: m.InquiriesPage })))
const CommissionCalculatorPage = lazy(() =>
  import('@/pages/CommissionCalculatorPage').then((m) => ({ default: m.CommissionCalculatorPage }))
)

function LazyBoundary({ children }: { children: ReactNode }) {
  return <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
}

export function AppRoutes() {
  return (
    <LazyBoundary>
      <Routes>
        <Route
          path="/login"
          element={
            <PageErrorBoundary>
              <LoginPage />
            </PageErrorBoundary>
          }
        />
        <Route element={<RequireAgent />}>
          <Route path="/advisor" element={<AdvisorLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path=":section" element={<AdvisorDashboard />} />
          </Route>
        </Route>
        <Route element={<RequireAdmin />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="contracts" element={<AdminContractsPage />} />
            <Route path="create-by-tracking" element={<CreateContractByTrackingPage />} />
            <Route path="review" element={<ReviewQueuePage />} />
            <Route path="audit" element={<AuditLogPage />} />
            <Route path="finance" element={<AdminFinancePage />} />
            <Route path="agencies" element={<AdminAgenciesPage />} />
            <Route path="properties" element={<AdminPropertiesPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
            <Route path="blog" element={<AdminBlogPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
            <Route path="withdrawals" element={<AdminWithdrawalsPage />} />
            <Route path="ratings" element={<AdminRatingsPage />} />
            <Route path="support" element={<AdminSupportPage />} />
            <Route path="notifications" element={<AdminNotificationsPage />} />
            <Route path="system" element={<AdminSystemPage />} />
            <Route path="workspace">
              <Route index element={<Navigate to="home" replace />} />
              <Route path="home" element={<HomePage />} />
              <Route path="market" element={<MarketPage />} />
              <Route path="contracts/sale" element={<SaleContractWizardPage />} />
              <Route path="contracts/exchange" element={<ExchangeContractWizardPage />} />
              <Route path="contracts/construction" element={<ConstructionContractWizardPage />} />
              <Route path="contracts" element={<ContractsPage />} />
              <Route path="inquiries" element={<InquiriesPage />} />
              <Route path="commission-calculator" element={<CommissionCalculatorPage />} />
              <Route path="need" element={<NeedPage />} />
              <Route path="property" element={<PropertyPage />} />
              <Route path="listing" element={<ListingPage />} />
              <Route path="account" element={<AccountPage />} />
              <Route path="wallet" element={<WalletPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="blog" element={<BlogPage />} />
              <Route path="support" element={<SupportTicketsPage />} />
              <Route path="ratings" element={<RatingPage />} />
              <Route path="my-properties" element={<MyPropertiesPage />} />
            </Route>
          </Route>
        </Route>
        <Route element={<MainLayout />}>
          <Route index element={<HomePage />} />
          <Route path="market" element={<MarketPage />} />
          <Route path="contracts" element={<ContractsPage />} />
          <Route path="inquiries" element={<InquiriesPage />} />
          <Route path="commission-calculator" element={<CommissionCalculatorPage />} />
          <Route path="contracts/sale" element={<SaleContractWizardPage />} />
          <Route path="contracts/exchange" element={<ExchangeContractWizardPage />} />
          <Route path="contracts/construction" element={<ConstructionContractWizardPage />} />
          <Route path="need" element={<NeedPage />} />
          <Route path="property" element={<PropertyPage />} />
          <Route path="listing" element={<ListingPage />} />
          <Route path="account" element={<AccountPage />} />
          <Route path="wallet" element={<WalletPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="blog" element={<BlogPage />} />
          <Route path="support" element={<SupportTicketsPage />} />
          <Route path="ratings" element={<RatingPage />} />
          <Route path="my-properties" element={<MyPropertiesPage />} />
          <Route path="agent/:id" element={<AgentProfilePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </LazyBoundary>
  )
}
