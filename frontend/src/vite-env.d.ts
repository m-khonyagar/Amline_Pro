/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** قرارداد اجاره — ویزارد چندمرحله‌ای Figma */
  readonly VITE_FIGMA_RENT_WIZARD?: string
  readonly VITE_GA_MEASUREMENT_ID?: string
  readonly VITE_MATOMO_URL?: string
  readonly VITE_MATOMO_SITE_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
