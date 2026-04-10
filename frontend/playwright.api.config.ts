import { defineConfig } from '@playwright/test'

/** فقط تست API مستقیم به بک‌اند — بدون Vite. پیش‌نیاز: uvicorn روی پورت ۸۰۰۰ */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/backend-api.spec.ts',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:8000',
  },
})
