import { RefreshCw, ServerCrash } from 'lucide-react'
import { Button } from './Button'

interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
}

export function ErrorState({ title, message, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-md border border-red-200 bg-red-50/70 px-6 py-10 text-center"
    >
      <div className="mb-3 flex size-10 items-center justify-center rounded-md bg-white text-critical shadow-card">
        <ServerCrash className="size-5" aria-hidden="true" />
      </div>
      <p className="text-sm font-semibold text-navy-900">{title ?? 'Could not load data'}</p>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600">{message}</p>
      {onRetry ? (
        <Button
          variant="secondary"
          className="mt-4"
          icon={<RefreshCw className="size-3.5" aria-hidden="true" />}
          onClick={onRetry}
        >
          Try again
        </Button>
      ) : null}
    </div>
  )
}
