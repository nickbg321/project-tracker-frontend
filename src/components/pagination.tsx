import { Link } from '@tanstack/react-router'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { formatNumber } from '@/lib/format'
import { lastPage, PAGE_SIZE, pageNumbers } from '@/lib/search'

/** Links to the other pages of the current route, keeping its filters. */
export function Pagination({ page, total }: { page: number; total: number }) {
  const last = lastPage(total)
  if (last === 1) return null

  const from = (page - 1) * PAGE_SIZE + 1
  const to = Math.min(page * PAGE_SIZE, total)
  return (
    <nav
      aria-label="Pages"
      className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row"
    >
      <p className="text-sm text-muted-foreground tabular-nums">
        {formatNumber(from)}–{formatNumber(to)} of {formatNumber(total)}
      </p>
      <div className="flex items-center sm:gap-1">
        <PageLink label="Previous page" page={page - 1} disabled={page === 1}>
          <ChevronLeftIcon />
        </PageLink>
        {pageNumbers(page, last).map((number, index) =>
          number === null ? (
            <span
              key={`gap-${index}`}
              aria-hidden
              className="w-6 text-center text-muted-foreground"
            >
              …
            </span>
          ) : (
            <PageLink
              key={number}
              label={`Page ${formatNumber(number)}`}
              page={number}
              current={number === page}
            >
              {formatNumber(number)}
            </PageLink>
          ),
        )}
        <PageLink label="Next page" page={page + 1} disabled={page >= last}>
          <ChevronRightIcon />
        </PageLink>
      </div>
    </nav>
  )
}

interface PageLinkProps {
  label: string
  page: number
  current?: boolean
  disabled?: boolean
  children: ReactNode
}

function PageLink({ label, page, current, disabled, children }: PageLinkProps) {
  if (disabled) {
    return (
      <Button variant="ghost" size="icon" aria-label={label} disabled>
        {children}
      </Button>
    )
  }
  return (
    <Button variant={current ? 'default' : 'ghost'} className="min-w-8 px-1.5 tabular-nums" asChild>
      <Link
        to="."
        search={(search) => ({ ...search, page: page === 1 ? undefined : page })}
        // Otherwise the router also marks page 1 as current on every other page.
        activeOptions={{ exact: true, explicitUndefined: true }}
        aria-label={label}
        aria-current={current ? 'page' : undefined}
      >
        {children}
      </Link>
    </Button>
  )
}
