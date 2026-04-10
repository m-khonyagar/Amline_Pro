// filename: src/lib/analytics.ts

type GtagFn = (...args: unknown[]) => void

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: GtagFn
    _paq?: unknown[][]
  }
}

let initialized = false

function hasGa(): boolean {
  return Boolean(import.meta.env.VITE_GA_MEASUREMENT_ID)
}

function matomoReady(): boolean {
  return Array.isArray(window._paq)
}

export function initAnalytics(): void {
  if (typeof window === 'undefined' || initialized) return
  initialized = true

  const gaId = import.meta.env.VITE_GA_MEASUREMENT_ID
  if (gaId) {
    const s = document.createElement('script')
    s.async = true
    s.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`
    document.head.appendChild(s)
    window.dataLayer = window.dataLayer || []
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer!.push(args)
    }
    window.gtag('js', new Date())
    window.gtag('config', gaId, { send_page_view: false })
  }

  window.addEventListener(
    'error',
    (e) => {
      trackError('js_error', e.message, e.error instanceof Error ? e.error.stack : undefined)
    },
    true
  )
  window.addEventListener('unhandledrejection', (e) => {
    trackError('unhandledrejection', String(e.reason))
  })
}

export function trackPageView(path: string, title?: string): void {
  const gaId = import.meta.env.VITE_GA_MEASUREMENT_ID
  if (gaId && window.gtag) {
    window.gtag('config', gaId, {
      page_path: path,
      page_title: title ?? document.title,
    })
  }
  if (matomoReady()) {
    window._paq!.push(['setCustomUrl', path])
    window._paq!.push(['setDocumentTitle', title ?? document.title])
    window._paq!.push(['trackPageView'])
  }
}

export function trackEvent(name: string, params?: Record<string, string | number | boolean>): void {
  if (hasGa() && window.gtag) {
    window.gtag('event', name, params ?? {})
  }
  if (matomoReady()) {
    const cats = params ? Object.entries(params).map(([k, v]) => `${k}=${v}`).join(',') : ''
    window._paq!.push(['trackEvent', 'amline', name, cats])
  }
}

export function trackLogin(method: string): void {
  trackEvent('login', { method })
}

export function trackContractCreated(): void {
  trackEvent('contract_created')
}

export function trackError(
  kind: string,
  message: string,
  stack?: string
): void {
  trackEvent('client_error', {
    kind,
    message: message.slice(0, 200),
    has_stack: Boolean(stack),
  })
  if (import.meta.env.DEV && stack) {
    console.warn('[analytics error]', kind, message, stack)
  }
}
