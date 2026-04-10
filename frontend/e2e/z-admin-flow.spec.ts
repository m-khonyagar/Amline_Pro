import { test, expect } from '@playwright/test'
import { canAccessAdminApi, loginWithDevOtp, toastSuccess } from './helpers'

test.describe('Admin panel flow', () => {
  test('کاربران، صف بررسی، گزارشات (نیاز به نقش ادمین)', async ({ page, request }) => {
    test.setTimeout(120_000)
    await loginWithDevOtp(page, 'real')
    const token = await page.evaluate(() => localStorage.getItem('amline_token'))
    test.skip(!token, 'توکن ورود در localStorage یافت نشد')
    const isAdmin = await canAccessAdminApi(request, token!)
    test.skip(!isAdmin, 'کاربر 09100000000 باید در دیتابیس نقش admin داشته باشد')

    await page.goto('/admin/users')
    await expect(page.getByRole('heading', { name: 'کاربران' })).toBeVisible()
    await expect(page.locator('table')).toBeVisible()

    const rowCount = await page.locator('tbody tr').count()
    test.skip(rowCount === 0, 'جدول کاربران خالی است؛ حداقل یک کاربر لازم است')

    const editBtn = page.getByRole('button', { name: 'ویرایش' }).first()
    await editBtn.click({ timeout: 30_000 })
    await page.getByLabel('نقش').selectOption('agent')
    await page.getByRole('button', { name: 'ذخیره' }).click()
    await expect(toastSuccess(page, /ذخیره شد/)).toBeVisible()

    await page.goto('/admin/review')
    await expect(page.getByRole('heading', { name: 'صف بررسی' })).toBeVisible()
    const approveRow = page.getByRole('button', { name: 'تأیید' }).first()
    if (await approveRow.isVisible()) {
      await approveRow.click()
      await page.getByRole('button', { name: 'تأیید نهایی' }).click()
      await expect(toastSuccess(page, /تأیید شد/)).toBeVisible()
    }

    await page.goto('/admin/reports')
    await expect(page.getByRole('heading', { name: 'گزارشات پیشرفته' })).toBeVisible()
    const dateInputs = page.locator('input[type="date"]')
    await dateInputs.nth(0).fill('2025-01-01')
    await dateInputs.nth(1).fill('2025-12-29')
    await page.getByRole('button', { name: 'دانلود گزارش' }).click()
  })
})
