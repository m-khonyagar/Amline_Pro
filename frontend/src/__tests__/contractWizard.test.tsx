import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ContractWizard } from '@/components/contract/ContractWizard'
import { ToastProvider } from '@/contexts/ToastContext'
import { STORAGE_CONTRACT_DRAFT_KEY } from '@/lib/constants'

vi.mock('@/lib/api', () => {
  const api = {
    get: vi.fn(),
    post: vi.fn(),
    interceptors: {
      request: { use: vi.fn(), eject: vi.fn() },
      response: { use: vi.fn(), eject: vi.fn() },
    },
  }
  return { default: api }
})

vi.mock('@/lib/analytics', () => ({
  trackContractCreated: vi.fn(),
  trackLogin: vi.fn(),
}))

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: {
      id: 'u1',
      mobile: '09120000000',
      national_code: null,
      full_name: 'کاربر تست',
      role: 'user',
      trust_score: 80,
      is_active: true,
      created_at: '2025-01-01T00:00:00Z',
    },
    isAuthenticated: true,
    isLoading: false,
    sendOTP: vi.fn(),
    verifyOTP: vi.fn(),
    logout: vi.fn(),
    reloadUser: vi.fn(),
  }),
}))

function renderWizard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <ContractWizard />
      </ToastProvider>
    </QueryClientProvider>
  )
}

describe('ContractWizard', () => {
  beforeEach(() => {
    localStorage.removeItem(STORAGE_CONTRACT_DRAFT_KEY)
  })

  it('selects role and advances to owner step', async () => {
    const user = userEvent.setup()
    renderWizard()

    expect(screen.getByText(/مرحله 1 از 8/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^مالک$/ }))
    await user.click(screen.getByRole('button', { name: /مرحله بعد/i }))

    expect(screen.getByText(/مرحله 2 از 8/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/نام و نام خانوادگی مالک/i)).toBeInTheDocument()
  })
})
