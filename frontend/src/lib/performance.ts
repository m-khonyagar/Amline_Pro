// filename: src/lib/performance.ts
import { onCLS, onFCP, onINP, onLCP, onTTFB, type Metric } from 'web-vitals'
import { trackEvent } from '@/lib/analytics'

function sendToAnalytics(metric: Metric) {
  if (import.meta.env.DEV) {
    console.log('[Web Vitals]', metric.name, metric.value, metric.rating)
  }
  trackEvent('web_vitals', {
    name: metric.name,
    value: Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value),
    rating: metric.rating,
    id: metric.id,
  })
}

/** اندازه‌گیری Core Web Vitals و ارسال به analytics */
export function reportWebVitals(): void {
  onCLS(sendToAnalytics)
  onINP(sendToAnalytics)
  onLCP(sendToAnalytics)
  onFCP(sendToAnalytics)
  onTTFB(sendToAnalytics)
}

const CRITICAL_PATHS = ['/market', '/contracts', '/advisor/dashboard'] as const

/** پیش‌بارگذاری مسیرهای مهم (SPA: کش HTML/باندل بهتر می‌شود) */
export function preloadCriticalPages(): void {
  if (typeof document === 'undefined') return
  const origin = window.location.origin
  CRITICAL_PATHS.forEach((path) => {
    const link = document.createElement('link')
    link.rel = 'prefetch'
    link.href = `${origin}${path}`
    link.as = 'document'
    document.head.appendChild(link)
  })
}

/** برای استفاده با CDN تصویر در آینده (الگوی next/image) */
export function imageLoader({
  src,
  width,
  quality,
}: {
  src: string
  width: number
  quality?: number
}): string {
  const q = quality ?? 75
  const sep = src.includes('?') ? '&' : '?'
  return `${src}${sep}w=${width}&q=${q}`
}

export function initPerformance(): void {
  reportWebVitals()
  const runPrefetch = () => preloadCriticalPages()
  const ric = globalThis.requestIdleCallback
  if (typeof ric === 'function') {
    ric.call(globalThis, runPrefetch, { timeout: 3000 })
  } else {
    globalThis.setTimeout(runPrefetch, 2000)
  }
}
