import type { ProjectStatus } from '@/api/projects'
import type { TaskStatus } from '@/api/tasks'

export const PAGE_SIZE = 20
const MAX_PAGE = 1_000_000 // keeps the offset within the API's int32

export const MAX_QUERY_LENGTH = 200 // the API's limit

export const PROJECT_STATUSES = {
  pending: 'Pending',
  completed: 'Completed',
} satisfies Record<ProjectStatus, string>

export const TASK_STATUSES = {
  open: 'Open',
  in_progress: 'In progress',
  done: 'Done',
} satisfies Record<TaskStatus, string>

interface ListSearch {
  page?: number
  q?: string
}

export interface ProjectSearch extends ListSearch {
  status?: ProjectStatus
}

export interface TaskSearch extends ListSearch {
  status?: TaskStatus
  overdue?: true
}

/** Anything that is not a usable page number is dropped, which means page 1. */
export function parsePage(value: unknown): number | undefined {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= MAX_PAGE
    ? Number(value)
    : undefined
}

/** The text to search for. The router turns ?q=123 into a number and ?q=true into a boolean. */
export function parseQuery(value: unknown): string | undefined {
  if (!['string', 'number', 'boolean'].includes(typeof value)) return undefined
  return String(value).trim().slice(0, MAX_QUERY_LENGTH) || undefined
}

// The parsers name every parameter, with undefined for a value that is not
// usable: the router merges their result over the URL, so one that is left out
// would keep the unusable value.

function parseListSearch(search: Record<string, unknown>): ListSearch {
  return { page: parsePage(search.page), q: parseQuery(search.q) }
}

export function parseProjectSearch(search: Record<string, unknown>): ProjectSearch {
  return {
    ...parseListSearch(search),
    status: isProjectStatus(search.status) ? search.status : undefined,
  }
}

export function parseTaskSearch(search: Record<string, unknown>): TaskSearch {
  return {
    ...parseListSearch(search),
    status: isTaskStatus(search.status) ? search.status : undefined,
    overdue: search.overdue === true ? true : undefined,
  }
}

export function isProjectStatus(value: unknown): value is ProjectStatus {
  return typeof value === 'string' && Object.hasOwn(PROJECT_STATUSES, value)
}

export function isTaskStatus(value: unknown): value is TaskStatus {
  return typeof value === 'string' && Object.hasOwn(TASK_STATUSES, value)
}

export function lastPage(total: number) {
  return Math.max(1, Math.ceil(total / PAGE_SIZE))
}

/** The page numbers to offer, at most seven slots. Null stands for a gap. */
export function pageNumbers(page: number, last: number): (number | null)[] {
  if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1)
  if (page <= 4) return [1, 2, 3, 4, 5, null, last]
  if (page >= last - 3) return [1, null, last - 4, last - 3, last - 2, last - 1, last]
  return [1, null, page - 1, page, page + 1, null, last]
}
