import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl py-10">
      <EmptyState
        icon={<Compass className="size-4" aria-hidden="true" />}
        title="This route does not exist"
        description="The PartPing workspace has eight routes in Phase 1. Use the sidebar or return to the Command Center."
        action={
          <Link to="/dashboard">
            <Button variant="primary" icon={<ArrowLeft className="size-4" aria-hidden="true" />}>
              Back to Command Center
            </Button>
          </Link>
        }
      />
    </div>
  )
}
