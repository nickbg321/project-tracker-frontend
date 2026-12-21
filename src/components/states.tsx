import type { UseQueryResult } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Loader2Icon, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  children?: ReactNode
}

export function EmptyState({ icon: Icon, title, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center">
      <Icon className="size-8 text-muted-foreground" aria-hidden />
      <p className="font-medium">{title}</p>
      {children}
    </div>
  )
}

export function LoadError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-xl border px-6 py-14 text-center"
    >
      <p>{error.message}</p>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}

export function NotFound({ title }: { title: string }) {
  return (
    <div className="flex flex-col items-center gap-4 py-20 text-center">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-muted-foreground">It may have been deleted, or the link is wrong.</p>
      <Button asChild>
        <Link to="/projects">Go to projects</Link>
      </Button>
    </div>
  )
}

export function ListSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-2">
      {[0, 1, 2, 3, 4].map((row) => (
        <Skeleton key={row} className="h-16 rounded-xl" />
      ))}
    </div>
  )
}

interface QueryListProps<List> {
  query: UseQueryResult<List>
  label: string
  children: (list: List) => ReactNode
}

/**
 * A list from the API in all its loading states: placeholders when there is nothing to show yet,
 * otherwise the previous list until the one asked for arrives. Reloads of the same list are silent.
 */
export function QueryList<List extends { items: unknown[] }>({
  query: { data, error, refetch, isPlaceholderData },
  label,
  children,
}: QueryListProps<List>) {
  // An empty list from the previous search says nothing about this one.
  if (!data || (isPlaceholderData && data.items.length === 0)) {
    return error ? (
      <LoadError error={error} onRetry={() => void refetch()} />
    ) : (
      <ListSkeleton label={label} />
    )
  }
  return (
    <StaleList stale={isPlaceholderData} label={label}>
      {children(data)}
    </StaleList>
  )
}

interface StaleListProps {
  /** The list is still the previous one, while the one asked for loads. */
  stale: boolean
  label: string
  children: ReactNode
}

/**
 * Dims the old list and shows a spinner over it. Both wait for the same delay, so that they
 * appear together, and not at all when the answer is quick.
 */
function StaleList({ stale, label, children }: StaleListProps) {
  return (
    <div className="relative" aria-busy={stale}>
      {stale && (
        <div
          role="status"
          aria-label={label}
          className="pointer-events-none absolute inset-x-0 top-4 z-10 flex animate-in justify-center delay-300 fill-mode-both fade-in"
        >
          <span className="rounded-full border bg-popover p-2 shadow-sm">
            <Loader2Icon className="size-5 animate-spin" aria-hidden />
          </span>
        </div>
      )}
      <div className={stale ? 'opacity-60 transition-opacity delay-300' : undefined}>
        {children}
      </div>
    </div>
  )
}
