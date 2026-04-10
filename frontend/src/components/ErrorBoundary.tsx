import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Card, CardTitle } from '@/components/ui/Card'
import i18n from '@/i18n'

type Props = {
  children: ReactNode
  /** When this changes (e.g. route path), error state resets */
  resetKey?: string
  fallback?: ReactNode
}

type State = {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error, info.componentStack)
    }
  }

  componentDidUpdate(prevProps: Props) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, error: null })
    }
  }

  reset = () => {
    this.setState({ hasError: false, error: null })
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <DefaultErrorFallback error={this.state.error} onRetry={this.reset} />
      )
    }
    return this.props.children
  }
}

function DefaultErrorFallback({
  error,
  onRetry,
}: {
  error: Error | null
  onRetry: () => void
}) {
  const t = i18n.t.bind(i18n)
  return (
    <div className="mx-auto flex min-h-[40vh] max-w-lg flex-col justify-center px-4 py-8">
      <Card>
        <CardTitle className="text-right">{t('error.title')}</CardTitle>
        <p className="mt-2 text-right text-sm text-gray-600 dark:text-gray-300">
          {t('error.description')}
        </p>
        {import.meta.env.DEV && error ? (
          <pre
            className="mt-3 max-h-32 overflow-auto rounded-lg bg-gray-100 p-2 text-left text-xs text-red-800 dark:bg-gray-900 dark:text-red-200"
            dir="ltr"
          >
            {error.message}
          </pre>
        ) : null}
        <div className="mt-6 flex flex-wrap gap-2 justify-end">
          <Button type="button" variant="outline" onClick={onRetry}>
            {t('error.retry')}
          </Button>
          <Button type="button" onClick={() => (window.location.href = '/')}>
            {t('error.home')}
          </Button>
        </div>
      </Card>
    </div>
  )
}
