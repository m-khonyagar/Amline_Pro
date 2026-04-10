// filename: src/components/ui/Toast.tsx
import { useEffect } from 'react'
import { useToastContext, type ToastItem } from '@/contexts/ToastContext'
import { cn } from '@/lib/utils'

const DURATION: Record<ToastItem['type'], number> = {
  success: 2800,
  error: 4200,
}

function ToastHostItem({ toast, onDone }: { toast: ToastItem; onDone: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onDone, DURATION[toast.type])
    return () => window.clearTimeout(t)
  }, [toast.type, onDone])

  return (
    <div
      role="status"
      className={cn(
        'pointer-events-auto toast-enter rounded-xl px-4 py-3 text-sm shadow-lg ring-1',
        toast.type === 'success' && 'bg-primary text-white ring-primary/30',
        toast.type === 'error' && 'bg-red-600 text-white ring-red-500/30'
      )}
    >
      {toast.message}
    </div>
  )
}

export function ToastViewport() {
  const { toasts, dismiss } = useToastContext()

  return (
    <div
      className="pointer-events-none fixed left-1/2 top-4 z-[200] flex w-[min(100%-2rem,28rem)] -translate-x-1/2 flex-col gap-2"
      dir="rtl"
    >
      {toasts.map((t) => (
        <ToastHostItem key={t.id} toast={t} onDone={() => dismiss(t.id)} />
      ))}
    </div>
  )
}
