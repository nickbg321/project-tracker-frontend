import type { ProjectStatus } from '@/api/projects'
import { FilterMenu } from '@/components/filter-menu'
import {
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@/components/ui/dropdown-menu'
import { isProjectStatus, PROJECT_STATUSES } from '@/lib/search'

interface ProjectFilterProps {
  status?: ProjectStatus
  onChange: (status: ProjectStatus | undefined) => void
}

export function ProjectFilter({ status, onChange }: ProjectFilterProps) {
  return (
    <FilterMenu active={status && PROJECT_STATUSES[status]}>
      <DropdownMenuLabel>Status</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={status ?? ''}
        onValueChange={(value) => onChange(isProjectStatus(value) ? value : undefined)}
      >
        <DropdownMenuRadioItem value="">All</DropdownMenuRadioItem>
        {Object.entries(PROJECT_STATUSES).map(([value, label]) => (
          <DropdownMenuRadioItem key={value} value={value}>
            {label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </FilterMenu>
  )
}
