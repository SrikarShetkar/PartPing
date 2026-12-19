import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RefreshCw, TriangleAlert } from 'lucide-react'
import { Button } from './ui/Button'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep the console useful during development without leaking data.
    console.error('PartPing UI error', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="panel mx-auto mt-10 max-w-lg p-6 text-center">
          <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-md bg-red-50 text-critical">
            <TriangleAlert className="size-5" aria-hidden="true" />
          </div>
          <h1 className="text-base font-semibold text-navy-900">This screen could not be displayed</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            An unexpected interface error occurred. Reload the workspace to continue.
          </p>
          <p className="mt-2 font-mono text-[11px] text-slate-400">{this.state.message}</p>
          <Button
            variant="primary"
            className="mt-4"
            icon={<RefreshCw className="size-3.5" aria-hidden="true" />}
            onClick={() => window.location.reload()}
          >
            Reload workspace
          </Button>
        </div>
      )
    }

    return this.props.children
  }
}
