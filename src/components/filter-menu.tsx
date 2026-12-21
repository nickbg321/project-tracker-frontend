import { ListFilterIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface FilterMenuProps {
  /** Names the filters in effect, so a shortened list is never a surprise. */
  active?: string
  children: ReactNode
}

export function FilterMenu({ active, children }: FilterMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className={
            active &&
            'border-primary/30 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary aria-expanded:bg-primary/15 aria-expanded:text-primary dark:border-primary/30 dark:bg-primary/10 dark:hover:bg-primary/15'
          }
        >
          <ListFilterIcon /> {active ? `Filter: ${active}` : 'Filter'}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
