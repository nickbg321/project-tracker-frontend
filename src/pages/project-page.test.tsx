import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import type { Task } from '@/api/tasks'
import { server } from '@/test/server'
import { makeProject, makeTask, page, PROJECT_ID, renderApp } from '@/test/utils'

const path = `/projects/${PROJECT_ID}`
const tasksUrl = `*/api/projects/${PROJECT_ID}/tasks`
let tasks: Task[]
let listQueries: Record<string, string>[]
let patches: unknown[]

beforeEach(() => {
  tasks = [makeTask({ dueDate: '2026-12-12', overdue: true })]
  listQueries = []
  patches = []
  server.use(
    http.get(`*/api${path}`, () => HttpResponse.json(makeProject())),
    http.get(tasksUrl, ({ request }) => {
      listQueries.push(Object.fromEntries(new URL(request.url).searchParams))
      return HttpResponse.json(page(tasks))
    }),
    http.patch(`${tasksUrl}/:id`, async ({ request }) => {
      const body = (await request.json()) as Partial<Task>
      patches.push(body)
      tasks = tasks.map((t) => ({ ...t, ...body }))
      return HttpResponse.json(tasks[0])
    }),
  )
})

it('shows the project, its tasks and what is overdue', async () => {
  renderApp(path)
  expect(await screen.findByRole('heading', { name: 'Website relaunch' })).toBeInTheDocument()
  const row = await screen.findByRole('listitem', { name: 'Write copy' })
  expect(row).toHaveTextContent('Overdue')
  expect(row).toHaveTextContent('12 Dec 2026')
})

async function chooseFilter(user: UserEvent, name: string, role = 'menuitemradio') {
  await user.click(await screen.findByRole('button', { name: /^Filter/ }))
  await user.click(await screen.findByRole(role, { name }))
}

it('sends filters to the API and keeps them in the URL', async () => {
  const { router, user } = renderApp(path)
  await chooseFilter(user, 'In progress')
  await chooseFilter(user, 'Overdue', 'menuitemcheckbox')
  await waitFor(() =>
    expect(listQueries.at(-1)).toEqual({
      limit: '20',
      offset: '0',
      status: 'in_progress',
      overdue: 'true',
    }),
  )
  expect(router.state.location.search).toEqual({ status: 'in_progress', overdue: true })
})

it('ignores values in the URL that are not usable', async () => {
  renderApp(`${path}?status=nope&overdue=maybe&page=-3`)
  await screen.findByRole('listitem', { name: 'Write copy' })
  expect(listQueries).toEqual([{ limit: '20', offset: '0' }])
})

it('names the active filters on the button and clears them, keeping the search', async () => {
  const { router, user } = renderApp(`${path}?status=in_progress&overdue=true&q=copy`)
  expect(
    await screen.findByRole('button', { name: 'Filter: In progress, Overdue' }),
  ).toBeInTheDocument()
  await chooseFilter(user, 'Clear filters', 'menuitem')
  expect(await screen.findByRole('button', { name: 'Filter' })).toBeInTheDocument()
  expect(router.state.location.search).toEqual({ q: 'copy' })
  await user.click(screen.getByRole('button', { name: 'Filter' }))
  expect(await screen.findByRole('menuitemradio', { name: 'All' })).toBeChecked()
  expect(screen.queryByRole('menuitem', { name: 'Clear filters' })).not.toBeInTheDocument()
})

it('searches tasks together with the filters', async () => {
  const { router, user } = renderApp(`${path}?status=done&page=3`)
  await user.type(await screen.findByRole('searchbox', { name: 'Search tasks' }), 'copy')
  await waitFor(() => expect(router.state.location.search).toEqual({ status: 'done', q: 'copy' }))
  await chooseFilter(user, 'Overdue', 'menuitemcheckbox')
  await waitFor(() =>
    expect(listQueries.at(-1)).toEqual({
      limit: '20',
      offset: '0',
      status: 'done',
      overdue: 'true',
      q: 'copy',
    }),
  )
  await chooseFilter(user, 'All')
  await waitFor(() => expect(router.state.location.search).toEqual({ overdue: true, q: 'copy' }))
})

it('says when no task matches the search', async () => {
  tasks = []
  renderApp(`${path}?q=copy`)
  expect(await screen.findByText('No tasks match these filters')).toBeInTheDocument()
})

it('adds a task and clears filters that would hide it', async () => {
  let body: unknown
  server.use(
    http.post(tasksUrl, async ({ request }) => {
      body = await request.json()
      tasks = [makeTask({ id: '2'.repeat(8), description: 'Buy domain' }), ...tasks]
      return HttpResponse.json(tasks[0], { status: 201 })
    }),
  )
  const { router, user } = renderApp(`${path}?status=done&q=copy`)
  await user.click(await screen.findByRole('button', { name: 'Add task' }))
  const dialog = await screen.findByRole('dialog')
  const submit = within(dialog).getByRole('button', { name: 'Add task' })
  await user.click(submit)
  expect(within(dialog).getByLabelText('Description')).toHaveAccessibleDescription(
    'Describe the task',
  )
  expect(body).toBeUndefined()
  await user.type(within(dialog).getByLabelText('Description'), '  Buy domain ')
  await user.type(within(dialog).getByLabelText('Due date'), '2027-01-31')
  await user.click(submit)
  expect(await screen.findByRole('listitem', { name: 'Buy domain' })).toBeInTheDocument()
  expect(body).toEqual({ description: 'Buy domain', dueDate: '2027-01-31' })
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(router.state.location.search).toEqual({})
  expect(screen.getByRole('searchbox')).toHaveValue('')
})

it('sends only what changed, and null for a cleared due date', async () => {
  const { user } = renderApp(path)
  await user.click(await screen.findByRole('button', { name: 'Edit task: Write copy' }))
  const dialog = await screen.findByRole('dialog')
  await user.clear(within(dialog).getByLabelText('Due date'))
  await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(patches).toEqual([{ dueDate: null }])
})

it('changes the status from the menu', async () => {
  const { user } = renderApp(path)
  await user.click(await screen.findByRole('combobox', { name: 'Status of Write copy' }))
  await user.click(await screen.findByRole('option', { name: 'In progress' }))
  await waitFor(() => expect(patches).toEqual([{ status: 'in_progress' }]))
})

it('shows a new status at once and restores the old one if it fails', async () => {
  let fail = () => {}
  const held = new Promise<void>((resolve) => (fail = resolve))
  server.use(
    http.patch(`${tasksUrl}/:id`, async () => {
      await held
      return HttpResponse.json({ code: 'internal', message: 'boom' }, { status: 500 })
    }),
  )
  const { user } = renderApp(path)
  await user.click(await screen.findByRole('button', { name: 'Mark done: Write copy' }))
  expect(await screen.findByRole('button', { name: 'Reopen: Write copy' })).toBeInTheDocument()
  fail()
  expect(await screen.findByRole('button', { name: 'Mark done: Write copy' })).toBeInTheDocument()
  expect(await screen.findByText('Could not change the status')).toBeInTheDocument()
})

it('deletes a task only after confirmation', async () => {
  let deleted = 0
  server.use(
    http.delete(`${tasksUrl}/:id`, () => {
      deleted++
      tasks = []
      return new HttpResponse(null, { status: 204 })
    }),
  )
  const { user } = renderApp(path)
  const open = () => user.click(screen.getByRole('button', { name: 'Delete task: Write copy' }))
  await screen.findByRole('listitem', { name: 'Write copy' })
  await open()
  await user.click(await screen.findByRole('button', { name: 'Cancel' }))
  expect(deleted).toBe(0)
  await open()
  await user.click(await screen.findByRole('button', { name: 'Delete task' }))
  expect(await screen.findByText('No tasks yet')).toBeInTheDocument()
  expect(deleted).toBe(1)
})

it.each<[string, (user: UserEvent) => Promise<void>]>([
  [
    'marking a task done',
    (user) => user.click(screen.getByRole('button', { name: 'Mark done: Write copy' })),
  ],
  [
    'editing a task',
    async (user) => {
      await user.click(screen.getByRole('button', { name: 'Edit task: Write copy' }))
      await user.type(await screen.findByLabelText('Description'), '!')
      await user.click(screen.getByRole('button', { name: 'Save changes' }))
    },
  ],
  [
    'adding a task',
    async (user) => {
      await user.click(screen.getByRole('button', { name: 'Add task' }))
      const dialog = await screen.findByRole('dialog')
      await user.type(within(dialog).getByLabelText('Description'), 'x')
      await user.click(within(dialog).getByRole('button', { name: 'Add task' }))
    },
  ],
  [
    'deleting a task',
    async (user) => {
      await user.click(screen.getByRole('button', { name: 'Delete task: Write copy' }))
      await user.click(await screen.findByRole('button', { name: 'Delete task' }))
    },
  ],
])('shows the new project status after %s', async (_, change) => {
  let changed = false
  const answer = (response: Response) => () => {
    changed = true
    return response
  }
  server.use(
    http.get(`*/api${path}`, () =>
      HttpResponse.json(makeProject({ status: changed ? 'completed' : 'pending' })),
    ),
    http.post(tasksUrl, answer(HttpResponse.json(makeTask(), { status: 201 }))),
    http.patch(`${tasksUrl}/:id`, answer(HttpResponse.json(makeTask()))),
    http.delete(`${tasksUrl}/:id`, answer(new HttpResponse(null, { status: 204 }))),
  )
  const { user } = renderApp(path)
  await screen.findByRole('listitem', { name: 'Write copy' })
  expect(screen.getByText('Pending')).toBeInTheDocument()
  await change(user)
  expect(await screen.findByText('Completed')).toBeInTheDocument()
  expect(screen.queryByText('Pending')).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('Website relaunch')
})

it('deletes the project and returns to the list', async () => {
  server.use(
    http.delete(`*/api${path}`, () => new HttpResponse(null, { status: 204 })),
    http.get('*/api/projects', () => HttpResponse.json(page([]))),
  )
  const { router, user } = renderApp(path)
  await user.click(await screen.findByRole('button', { name: 'Delete' }))
  await user.click(await screen.findByRole('button', { name: 'Delete project' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/projects'))
})

it.each([404, 400])('shows not found when the API answers %i', async (status) => {
  server.use(
    http.get('*/api/projects/:id', () =>
      HttpResponse.json({ code: 'x', message: 'x' }, { status }),
    ),
    http.get('*/api/projects/:id/tasks', () =>
      HttpResponse.json({ code: 'x', message: 'x' }, { status }),
    ),
  )
  renderApp('/projects/nope')
  expect(await screen.findByRole('heading', { name: 'Project not found' })).toBeInTheDocument()
})
