// filename: src/hooks/useKeyboardNavigation.ts
import { useEffect } from 'react'

const OVERLAY_EVENT = 'amline-close-overlays'

/**
 * میانبرهای صفحه‌کلید: ESC بستن اورلی‌ها، Ctrl/Cmd+K جستجو، Alt+N اعلان‌ها
 */
export function useKeyboardNavigation() {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        window.dispatchEvent(new CustomEvent(OVERLAY_EVENT))
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        document.getElementById('global-search')?.focus()
      }

      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        document.getElementById('notifications')?.click()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])
}
