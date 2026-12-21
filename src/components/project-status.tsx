import { CircleCheckIcon } from 'lucide-react'
import type { ProjectStatus } from '@/api/projects'
import { Badge } from '@/components/ui/badge'
import { PROJECT_STATUSES } from '@/lib/search'

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const completed = status === 'completed'
  return (
    <Badge variant="outline" className={completed ? undefined : 'text-muted-foreground'}>
      {completed && (
        <CircleCheckIcon className="text-emerald-600 dark:text-emerald-400" aria-hidden />
      )}
      {PROJECT_STATUSES[status]}
    </Badge>
  )
}
