import type { Preview } from '@storybook/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@/i18n'
import { ToastProvider } from '@/contexts/ToastContext'
import '../src/index.css'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
})

const preview: Preview = {
  decorators: [
    (Story) => (
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <div className="min-h-screen bg-surface p-4 dark:bg-surface-dark">
              <Story />
            </div>
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>
    ),
  ],
}

export default preview
