import { test, expect } from '@playwright/test'

test('contracts page opens new contract wizard', async ({ page }) => {
  await page.goto('/contracts')
  await page.getByRole('button', { name: /قرارداد جدید/ }).click()
  await page.getByRole('button', { name: /قرارداد اجاره/ }).click()
  await page.getByRole('button', { name: 'مرحله بعد' }).click()
  await expect(page.getByText('مرحله 2 از 9 — نقش شما')).toBeVisible()
  await expect(page.getByRole('button', { name: 'مالک', exact: true })).toBeVisible()
})
