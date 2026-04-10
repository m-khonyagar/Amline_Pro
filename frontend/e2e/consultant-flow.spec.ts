import { test, expect, type Page } from '@playwright/test'
import { loginWithDevOtp, toastSuccess } from './helpers'

/** پاسخ‌های شبیه‌سازی‌شده برای پنل مشاور وقتی ورود mock است (توکن JWT واقعی نیست) */
async function mockConsultantApis(page: Page) {
  let visitListed = false
  const sampleVisit = {
    id: '00000000-0000-4000-8000-00000000ab01',
    client_name: 'علی رضایی',
    client_mobile: '09123456789',
    property_address: 'تهران، آدرس تست یکپارچگی',
    scheduled_at: new Date().toISOString(),
    status: 'pending' as const,
    notes: '',
  }

  await page.route('**/api/v1/consultant/visits**', async (route) => {
    const method = route.request().method()
    if (method === 'GET') {
      const body = visitListed
        ? { visits: [sampleVisit], total: 1, page: 1 }
        : { visits: [], total: 0, page: 1 }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
      return
    }
    if (method === 'POST') {
      visitListed = true
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ id: sampleVisit.id, status: 'pending', scheduled_at: sampleVisit.scheduled_at }),
      })
      return
    }
    await route.continue()
  })

  await page.route('**/api/v1/consultant/visits/*/status', async (route) => {
    if (route.request().method() === 'PATCH') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
      return
    }
    await route.continue()
  })

  await page.route('**/api/v1/consultant/properties**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) })
  })

  await page.route('**/api/v1/consultant/wallet**', async (route) => {
    const url = route.request().url()
    if (url.includes('/transactions')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ transactions: [], total: 0 }),
      })
      return
    }
    if (url.includes('/withdraw')) {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ id: 'w1', status: 'pending', amount: 100000 }),
        })
        return
      }
      await route.continue()
      return
    }
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ balance: 500000, pending_withdraw: 0, available: 500000 }),
      })
      return
    }
    await route.continue()
  })
}

test.describe('Consultant flow', () => {
  test('پنل مشاور: تقویم بازدید و تسویه (در صورت موجودی)', async ({ page }) => {
    test.setTimeout(120_000)

    await mockConsultantApis(page)

    await page.context().addInitScript(() => {
      localStorage.setItem(
        'amline_advisor_registered',
        JSON.stringify({
          completed: true,
          step: 5,
          fullName: 'مشاور تست',
          nationalId: '1234567890',
          mobile: '09100000000',
          title: 'مشاور',
          bio: '',
          docsNote: '',
        })
      )
    })

    await loginWithDevOtp(page, 'mock')

    await page.goto('/advisor/calendar')
    await expect(page.getByRole('heading', { name: 'تقویم بازدیدها' })).toBeVisible()

    await page.getByRole('button', { name: 'ثبت بازدید جدید' }).click()

    await page.locator('input[name="property_id"]').fill('demo-property-ref')
    await page.locator('input[name="client_name"]').fill('علی رضایی')
    await page.locator('input[name="client_mobile"]').fill('09123456789')

    const dt = new Date()
    dt.setHours(dt.getHours() + 2)
    const pad = (n: number) => String(n).padStart(2, '0')
    const localDt = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`
    await page.locator('input[name="scheduled_at"]').fill(localDt)

    await page.locator('form').getByRole('button', { name: /^ثبت بازدید$/ }).click()
    await expect(toastSuccess(page, /بازدید با موفقیت ثبت شد/)).toBeVisible()

    const firstVisit = page.getByRole('button').filter({ hasText: /تهران|آدرس ثبت‌شده|علی رضایی/ }).first()
    await firstVisit.click()
    const confirmBtn = page.getByRole('button', { name: 'تأیید بازدید' })
    if (await confirmBtn.isVisible()) {
      await confirmBtn.click()
      await expect(toastSuccess(page, /وضعیت بازدید/)).toBeVisible()
    }

    await page.goto('/advisor/withdraw')
    await expect(page.getByRole('heading', { name: 'کمیسیون و تسویه' })).toBeVisible()

    const withdrawBtn = page.getByRole('button', { name: 'درخواست تسویه' })
    if (await withdrawBtn.isEnabled()) {
      await withdrawBtn.click()
      await page.locator('input[type="number"]').fill('100000')
      await page.locator('input[name="sheba"]').fill('IR012345678901234567890123')
      await page.getByRole('button', { name: 'ثبت درخواست تسویه' }).click()
      await expect(toastSuccess(page, /درخواست تسویه با موفقیت ثبت شد/)).toBeVisible()
    }
  })
})
