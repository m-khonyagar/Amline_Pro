import { test, expect } from '@playwright/test'
import { API_BASE, getAccessToken } from './helpers'

/**
 * تست مستقیم API بک‌اند — بدون مرورگر.
 * پیش‌نیاز: سرور روی پورت ۸۰۰۰ و Redis برای OTP.
 */
test.describe.serial('Backend API (integration)', () => {
  let authToken: string
  let userId: string

  test('verify OTP and get token', async ({ request }) => {
    authToken = await getAccessToken(request)
    expect(authToken.length).toBeGreaterThan(10)
  })

  test('GET /auth/me', async ({ request }) => {
    const response = await request.get(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${authToken}` },
    })
    expect(response.status()).toBe(200)
    const me = (await response.json()) as { id: string }
    userId = me.id
    expect(userId).toMatch(/^[0-9a-f-]{36}$/i)
  })

  test('POST /contracts', async ({ request }) => {
    const response = await request.post(`${API_BASE}/contracts`, {
      headers: { Authorization: `Bearer ${authToken}` },
      data: {
        tenant_id: userId,
        property_address: 'تهران، تست یکپارچگی',
        property_area: 100,
        property_rooms: 3,
        deposit_amount: 500_000_000,
        rent_amount: 25_000_000,
        start_date: '2026-01-01',
        end_date: '2027-01-01',
        commission_amount: 1_500_000,
      },
    })
    expect(response.status()).toBe(201)
  })

  test('GET /contracts', async ({ request }) => {
    const response = await request.get(`${API_BASE}/contracts`, {
      headers: { Authorization: `Bearer ${authToken}` },
    })
    expect(response.status()).toBe(200)
    const data = (await response.json()) as { items: unknown[] }
    expect(Array.isArray(data.items)).toBe(true)
  })
})
