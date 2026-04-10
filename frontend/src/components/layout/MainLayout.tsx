// filename: src/components/layout/MainLayout.tsx
import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { PageErrorBoundary } from '@/components/PageErrorBoundary'
import { Header } from './Header'
import { Sidebar } from './Sidebar'
import { BottomNav } from './BottomNav'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/hooks/useToast'

export function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const { showToast } = useToast()

  useEffect(() => {
    const onCloseOverlays = () => {
      setNotifOpen(false)
      setSidebarOpen(false)
    }
    window.addEventListener('amline-close-overlays', onCloseOverlays)
    return () => window.removeEventListener('amline-close-overlays', onCloseOverlays)
  }, [])

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-h-screen flex-1 flex-col pb-20 md:pb-0">
        <Header
          onOpenSidebar={() => setSidebarOpen(true)}
          onOpenNotifications={() => setNotifOpen(true)}
        />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
          <PageErrorBoundary>
            <Outlet />
          </PageErrorBoundary>
        </main>
      </div>
      <BottomNav />
      <Modal open={notifOpen} onClose={() => setNotifOpen(false)} title="اعلان‌ها" size="sm">
        <p className="text-right text-sm text-gray-600 dark:text-gray-300">
          اعلان جدیدی ندارید. به‌زودی اطلاع‌رسانی قراردادها و پیام‌ها اینجا نمایش داده می‌شود.
        </p>
        <div className="mt-4 flex justify-start">
          <button
            type="button"
            className="text-sm text-primary underline dark:text-accent"
            onClick={() => {
              showToast('نمونه اعلان تستی', 'success')
              setNotifOpen(false)
            }}
          >
            تست Toast
          </button>
        </div>
      </Modal>
    </div>
  )
}
