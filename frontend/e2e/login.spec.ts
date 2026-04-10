import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/auth/send-otp', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'ok', expires_in: 120 }),
    })
  })
  await page.route('**/api/v1/auth/verify-otp', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ access_token: 'test-access', refresh_token: 'test-refresh' }),
    })
  })
  await page.route('**/api/v1/auth/me', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: '1',
        mobile: '09123456789',
        national_code: null,
        full_name: 'E2E User',
        role: 'user',
        trust_score: 0,
        is_active: true,
        created_at: '2025-01-01T00:00:00Z',
      }),
    })
  })
})

test('OTP login flow reaches home', async ({ page }) => {
  await page.goto('/login')
  await page.getByPlaceholder('09123456789').fill('09123456789')
  await page.getByRole('button', { name: /ارسال کد/ }).click()
  await expect(page.getByLabel(/کد OTP شش رقمی/)).toBeVisible()
  await page.getByLabel(/کد OTP شش رقمی/).fill('123456')
  await page.getByRole('button', { name: /^تأیید$/ }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1, name: /املاین/ })).toBeVisible()
})
