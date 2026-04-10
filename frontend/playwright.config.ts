import { defineConfig, devices } from '@playwright/test'

/** تست‌های مرورگر؛ پروکسی Vite به بک‌اند روی :8000 — بدون سرور بک‌اند، درخواست‌های API خطا می‌دهند. */
export default defineConfig({
  testDir: './e2e',
  testIgnore: '**/backend-api.spec.ts',
  /** یک‌به‌یک برای جلوگیری از تداخل سقف ارسال OTP و race روی localStorage */
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'html',
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
    locale: 'fa-IR',
    viewport: { width: 1280, height: 720 },
  },
  /** در صورت نبودن باینری دانلودشده، از Chrome نصب‌شده روی سیستم استفاده می‌شود */
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: process.env.PW_USE_BUNDLED_CHROMIUM ? undefined : 'chrome',
      },
    },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 3000',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
