import { test, expect } from '@playwright/test'
import { loginWithDevOtp, toastSuccess } from './helpers'

test.describe('Full user flow', () => {
  test('ورود، قراردادها، ثبت قرارداد اجاره', async ({ page }) => {
    test.setTimeout(180_000)

    await page.context().addInitScript(() => {
      localStorage.removeItem('amline_contract_wizard_draft')
    })

    await loginWithDevOtp(page, 'real')

    await page.goto('/contracts')
    await expect(page.getByRole('heading', { name: 'قراردادها' })).toBeVisible()

    await page.getByRole('button', { name: 'قرارداد جدید' }).click()

    await page.getByRole('button', { name: /قرارداد اجاره/ }).click()
    await page.getByRole('button', { name: 'مرحله بعد' }).click()

    await page.getByRole('button', { name: 'مالک', exact: true }).click()
    await page.getByRole('button', { name: 'مرحله بعد' }).click()

    await page.getByLabel('نام و نام خانوادگی').fill('احمد محمدی')
    await page.getByLabel('شماره موبایل').fill('09121111111')
    await page.getByRole('button', { name: 'مرحله بعد' }).click()

    await page.getByLabel('نام و نام خانوادگی').fill('علی رضایی')
    await page.getByLabel('شماره موبایل').fill('09132222222')
    await page.getByRole('button', { name: 'مرحله بعد' }).click()

    await page.getByLabel('نوع ملک').selectOption('apartment')
    await page.getByLabel('آدرس کامل').fill('تهران، پونک، خیابان تست')
    await page.getByLabel('متراژ (متر مربع)').fill('85')
    await page.getByRole('button', { name: 'مرحله بعد' }).click()

    await page.getByRole('button', { name: 'مرحله بعد' }).click()

    await page.getByLabel('مبلغ رهن (ریال)').fill('100000000')
    await page.getByLabel('اجاره ماهانه (ریال)').fill('25000000')
    await page.getByRole('button', { name: 'مرحله بعد' }).click()

    await page.getByLabel(/شاهد اول — نام/).fill('شاهد یک')
    await page.getByLabel(/شاهد دوم — نام/).fill('شاهد دو')
    await page.getByRole('button', { name: 'مرحله بعد' }).click()

    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'ثبت قرارداد در سامانه' }).click()

    await expect(toastSuccess(page, /قرارداد با موفقیت ثبت شد/)).toBeVisible()
  })
})
