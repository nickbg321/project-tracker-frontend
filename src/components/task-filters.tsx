import { FilterMenu } from '@/components/filter-menu'
import {
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { isTaskStatus, TASK_STATUSES, type TaskSearch } from '@/lib/search'

type Filters = Pick<TaskSearch, 'status' | 'overdue'>

interface TaskFiltersProps {
  filters: Filters
  onChange: (filters: Filters) => void
}

export function TaskFilters({ filters: { status, overdue }, onChange }: TaskFiltersProps) {
  const active = [status && TASK_STATUSES[status], overdue && 'Overdue'].filter(Boolean).join(', ')
  return (
    <FilterMenu active={active}>
      <DropdownMenuLabel>Status</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={status ?? ''}
        onValueChange={(value) =>
          onChange({ status: isTaskStatus(value) ? value : undefined, overdue })
        }
      >
        <DropdownMenuRadioItem value="">All</DropdownMenuRadioItem>
        {Object.entries(TASK_STATUSES).map(([value, label]) => (
          <DropdownMenuRadioItem key={value} value={value}>
            {label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
      <DropdownMenuCheckboxItem
        checked={Boolean(overdue)}
        onCheckedChange={(checked) => onChange({ status, overdue: checked || undefined })}
      >
        Overdue
      </DropdownMenuCheckboxItem>
      {active && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => onChange({})}>Clear filters</DropdownMenuItem>
        </>
      )}
    </FilterMenu>
  )
}
