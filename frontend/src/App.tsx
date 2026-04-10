// filename: src/App.tsx
import { HelmetProvider } from 'react-helmet-async'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from '@/contexts/ThemeContext'
import { AuthProvider } from '@/contexts/AuthContext'
import { ToastProvider } from '@/contexts/ToastContext'
import { ToastViewport } from '@/components/ui/Toast'
import { RouteAnalytics } from '@/components/RouteAnalytics'
import { useKeyboardNavigation } from '@/hooks/useKeyboardNavigation'
import { AppRoutes } from './routes'

function KeyboardNavigationLayer() {
  useKeyboardNavigation()
  return null
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

export default function App() {
  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <BrowserRouter>
                <KeyboardNavigationLayer />
                <RouteAnalytics />
                <AppRoutes />
                <ToastViewport />
              </BrowserRouter>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </HelmetProvider>
  )
}
