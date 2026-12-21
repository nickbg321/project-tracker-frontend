import { createMemoryHistory } from '@tanstack/react-router'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Project } from '@/api/projects'
import type { Task } from '@/api/tasks'
import { App } from '@/app'
import { createQueryClient } from '@/lib/query-client'
import { createAppRouter } from '@/router'

export const PROJECT_ID = '01a297c9-adb7-7cd6-ab74-7a555a1e3f12'

export function renderApp(path: string) {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }))
  render(<App router={router} queryClient={createQueryClient({ retry: false })} />)
  return { router, user: userEvent.setup() }
}

export function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: PROJECT_ID,
    name: 'Website relaunch',
    description: 'New marketing site',
    status: 'pending',
    createdAt: '2026-12-21T08:48:26Z',
    updatedAt: '2026-12-21T08:48:26Z',
    ...overrides,
  }
}

export function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    projectId: PROJECT_ID,
    description: 'Write copy',
    status: 'open',
    overdue: false,
    createdAt: '2026-12-21T08:48:26Z',
    updatedAt: '2026-12-21T08:48:26Z',
    ...overrides,
  }
}

export function page<T>(items: T[], total = items.length, offset = 0) {
  return { items, total, limit: 20, offset }
}
