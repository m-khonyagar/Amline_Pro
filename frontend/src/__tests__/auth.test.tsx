import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { LoginPage } from '@/pages/LoginPage'
import { ToastProvider } from '@/contexts/ToastContext'
import { ToastViewport } from '@/components/ui/Toast'

const sendOTP = vi.fn()
const verifyOTP = vi.fn()

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
    isLoading: false,
    sendOTP,
    verifyOTP,
    logout: vi.fn(),
    reloadUser: vi.fn(),
  }),
}))

function renderLogin() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <LoginPage />
        <ToastViewport />
      </ToastProvider>
    </MemoryRouter>
  )
}

describe('LoginPage OTP flow', () => {
  afterEach(() => {
    cleanup()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    sendOTP.mockResolvedValue(undefined)
    verifyOTP.mockResolvedValue(undefined)
  })

  it('sends OTP when mobile is valid and advances to step 2', async () => {
    const user = userEvent.setup()
    renderLogin()

    await user.type(screen.getByPlaceholderText('09123456789'), '09123456789')
    await user.click(screen.getByRole('button', { name: /ارسال کد/i }))

    await waitFor(() => {
      expect(sendOTP).toHaveBeenCalledWith('09123456789')
    })

    expect(await screen.findByLabelText(/کد OTP شش رقمی/i)).toBeInTheDocument()
  })

  it('verifies OTP with six digits', async () => {
    const user = userEvent.setup()
    renderLogin()

    await user.type(screen.getByPlaceholderText('09123456789'), '09121111111')
    await user.click(screen.getByRole('button', { name: /ارسال کد/i }))

    await screen.findByLabelText(/کد OTP شش رقمی/i)
    await user.type(screen.getByLabelText(/کد OTP شش رقمی/i), '123456')
    await user.click(screen.getByRole('button', { name: /^تأیید$/ }))

    await waitFor(() => {
      expect(verifyOTP).toHaveBeenCalledWith('09121111111', '123456')
    })
  })
})
