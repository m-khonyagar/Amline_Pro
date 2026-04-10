import { test, expect } from '@playwright/test'

test.describe('Amline full flow (mocked API)', () => {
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
        body: JSON.stringify({ access_token: 'e2e-access', refresh_token: 'e2e-refresh' }),
      })
    })
    await page.route('**/api/v1/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'e2e-user',
          mobile: '09100000000',
          national_code: null,
          full_name: 'E2E User',
          role: 'user',
          trust_score: 50,
          is_active: true,
          created_at: '2025-01-01T00:00:00Z',
        }),
      })
    })
    await page.route('**/api/v1/contracts', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ items: [], total: 0 }),
        })
      } else {
        await route.continue()
      }
    })
  })

  test('login then open contracts tab and new contract wizard step 1', async ({ page }) => {
    await page.goto('/login')
    await page.getByPlaceholder('09123456789').fill('09100000000')
    await page.getByRole('button', { name: /ارسال کد/ }).click()
    await page.getByLabel(/کد OTP شش رقمی/).fill('123456')
    await page.getByRole('button', { name: /^تأیید$/ }).click()
    await expect(page).toHaveURL(/\/?$/)

    await page.goto('/contracts')
    await expect(page.getByRole('heading', { name: /قراردادها/ })).toBeVisible()

    await page.getByRole('button', { name: /قرارداد جدید/ }).click()
    await page.getByRole('button', { name: /قرارداد اجاره/ }).click()
    await page.getByRole('button', { name: 'مرحله بعد' }).click()
    await expect(page.getByText('مرحله 2 از 9 — نقش شما')).toBeVisible()
    await page.getByRole('button', { name: 'مالک', exact: true }).click()
    await page.getByRole('button', { name: /مرحله بعد/ }).click()
    await expect(page.getByLabel(/نام و نام خانوادگی/)).toBeVisible()
  })
})
