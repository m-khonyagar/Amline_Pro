import type { APIRequestContext, Page } from '@playwright/test'

export const API_BASE = process.env.API_BASE_URL ?? 'http://localhost:8000/api/v1'

async function installAuthMocks(page: Page) {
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
      body: JSON.stringify({
        access_token: 'e2e-mock-access',
        refresh_token: 'e2e-mock-refresh',
      }),
    })
  })
  await page.route('**/api/v1/auth/me', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: '00000000-0000-4000-8000-000000000099',
        mobile: '09100000000',
        national_code: null,
        full_name: 'E2E Mock',
        role: 'user',
        trust_score: 50,
        is_active: true,
        created_at: '2025-01-01T00:00:00Z',
      }),
    })
  })
}

/**
 * ورود با OTP
 * - mock: بدون تماس واقعی /auth (پیش‌فرض؛ برای اجرای پشت‌سرهم بدون سقف نرخ)
 * - real: تماس واقعی به بک‌اند (نیاز به Redis و is_development)
 */
const E2E_UI_REAL_MOBILE = '09100000002'

export async function loginWithDevOtp(page: Page, mode: 'mock' | 'real' = 'mock') {
  if (mode === 'mock') {
    await installAuthMocks(page)
  }
  const mobile = mode === 'real' ? E2E_UI_REAL_MOBILE : '09100000000'
  await page.goto('/login')
  await page.getByPlaceholder('09123456789').fill(mobile)
  await page.getByRole('button', { name: 'ارسال کد' }).click()
  const otpInput = page.getByLabel(/کد OTP شش رقمی/)
  await otpInput.waitFor({ state: 'visible', timeout: 25_000 })
  await otpInput.fill('111111')
  await page.getByRole('button', { name: /^تأیید$/ }).click()
  await page.waitForURL(/\/($|\?)/, { timeout: 25_000 })
}

/** موبایل دوم برای تست API جدا از UI تا سقف نرخ OTP تداخل نکند */
export async function getAccessToken(
  request: APIRequestContext,
  mobile: '09100000000' | '09100000001' = '09100000001'
): Promise<string> {
  await request.post(`${API_BASE}/auth/send-otp`, { data: { mobile } })
  const res = await request.post(`${API_BASE}/auth/verify-otp`, {
    data: { mobile, code: '111111' },
  })
  if (!res.ok()) {
    throw new Error(`verify-otp failed: ${res.status()} ${await res.text()}`)
  }
  const data = (await res.json()) as { access_token: string }
  return data.access_token
}

/** آیا کاربر فعلی نقش ادمین دارد (لیست کاربران ادمین بدون خطای ۴۰۳) */
export async function canAccessAdminApi(request: APIRequestContext, token: string): Promise<boolean> {
  const r = await request.get(`${API_BASE}/admin/users`, {
    headers: { Authorization: `Bearer ${token}` },
    params: { page: 1, limit: 1 },
  })
  return r.ok()
}

export function toastSuccess(page: Page, text: string | RegExp) {
  return page.getByRole('status').filter({ hasText: text })
}
