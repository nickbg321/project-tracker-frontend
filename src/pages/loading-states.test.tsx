import { screen, waitFor, within } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { REQUEST_TIMEOUT } from '@/api/client'
import { server } from '@/test/server'
import { makeProject, makeTask, page, PROJECT_ID, renderApp } from '@/test/utils'

const path = `/projects/${PROJECT_ID}`
const tasksUrl = `*/api${path}/tasks`

/** Holds responses back until released, like a slow backend. */
function hold() {
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  return { released, release }
}

beforeEach(() => {
  server.use(
    http.get('*/api/projects', () => HttpResponse.json(page([makeProject()], 50))),
    http.get(`*/api${path}`, () => HttpResponse.json(makeProject())),
    http.get(tasksUrl, () => HttpResponse.json(page([makeTask()], 50))),
  )
})

describe('first load', () => {
  it.each([
    ['/projects', '*/api/projects', 'Loading projects'],
    [path, `*/api${path}`, 'Loading project'],
    [path, tasksUrl, 'Loading tasks'],
  ])('at %s, waiting for %s, says "%s"', async (url, endpoint, label) => {
    const { released, release } = hold()
    server.use(
      http.get(endpoint, async () => {
        await released // then falls through to the handler above
      }),
    )
    renderApp(url)
    expect(await screen.findByRole('status', { name: label })).toBeInTheDocument()
    release()
    await waitFor(() => expect(screen.queryByRole('status', { name: label })).toBeNull())
  })

  it('shows loading again while retrying after an error', async () => {
    const { released, release } = hold()
    let failed = false
    server.use(
      http.get('*/api/projects', async () => {
        if (!failed) {
          failed = true
          return new HttpResponse('down', { status: 502 })
        }
        await released
      }),
    )
    const { user } = renderApp('/projects')
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('status', { name: 'Loading projects' })).toBeInTheDocument()
    release()
    expect(await screen.findByRole('link', { name: 'Website relaunch' })).toBeInTheDocument()
  })
})

it.each([
  ['/projects', '*/api/projects', 'Loading projects', 'Website relaunch'],
  [path, tasksUrl, 'Loading tasks', 'Write copy'],
])(
  'at %s, shows loading over the old list while changing page',
  async (url, endpoint, label, item) => {
    const { released, release } = hold()
    server.use(
      http.get(endpoint, async ({ request }) => {
        if (new URL(request.url).searchParams.get('offset') !== '0') await released
      }),
    )
    const { user } = renderApp(url)
    const list = await screen.findByRole('list')
    expect(await within(list).findByText(item)).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: label })).toBeNull()
    await user.click(screen.getByRole('link', { name: 'Page 2' }))
    expect(await screen.findByRole('status', { name: label })).toBeInTheDocument()
    expect(screen.getByText(item)).toBeInTheDocument()
    release()
    await waitFor(() => expect(screen.queryByRole('status', { name: label })).toBeNull())
  },
)

it('loads the tasks without waiting for the project, and only once', async () => {
  const { released, release } = hold()
  let taskRequests = 0
  server.use(
    http.get(`*/api${path}`, async () => {
      await released
    }),
    http.get(tasksUrl, () => {
      taskRequests++
    }),
  )
  renderApp(path)
  expect(await screen.findByRole('status', { name: 'Loading project' })).toBeInTheDocument()
  await waitFor(() => expect(taskRequests).toBe(1))
  release()
  expect(await screen.findByText('Write copy')).toBeInTheDocument()
  expect(taskRequests).toBe(1)
})

describe('changing a task status', () => {
  it('marks only that row busy, then reloads the list silently', async () => {
    const { released, release } = hold()
    let requests = 0
    server.use(
      http.get(tasksUrl, async () => {
        if (++requests > 1) await delay('infinite')
        return HttpResponse.json(
          page([makeTask(), makeTask({ id: '2', description: 'Buy domain' })]),
        )
      }),
      http.patch(`${tasksUrl}/:id`, async () => {
        await released
        return HttpResponse.json(makeTask({ status: 'done' }))
      }),
    )
    const { user } = renderApp(path)
    const row = await screen.findByRole('listitem', { name: 'Write copy' })
    expect(row).toHaveAttribute('aria-busy', 'false')
    await user.click(within(row).getByRole('button', { name: 'Mark done: Write copy' }))

    await waitFor(() => expect(row).toHaveAttribute('aria-busy', 'true'))
    expect(within(row).getByRole('button', { name: 'Reopen: Write copy' })).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: 'Buy domain' })).toHaveAttribute(
      'aria-busy',
      'false',
    )
    release()
    await waitFor(() => expect(row).toHaveAttribute('aria-busy', 'false'))
    expect(within(row).getByRole('button', { name: 'Reopen: Write copy' })).toBeInTheDocument()
    await waitFor(() => expect(requests).toBe(2))
    expect(screen.queryByRole('status', { name: 'Loading tasks' })).toBeNull()
  })

  it('sends quick changes to one task in order, and stays busy until the last', async () => {
    const { released, release } = hold()
    const sent: unknown[] = []
    let task = makeTask()
    server.use(
      http.get(tasksUrl, () => HttpResponse.json(page([task]))),
      http.patch(`${tasksUrl}/:id`, async ({ request }) => {
        const body = (await request.json()) as Partial<typeof task>
        sent.push(body.status)
        await released
        task = { ...task, ...body }
        return HttpResponse.json(task)
      }),
    )
    const { user } = renderApp(path)
    const row = await screen.findByRole('listitem', { name: 'Write copy' })
    await user.click(within(row).getByRole('button', { name: 'Mark done: Write copy' }))
    await user.click(await within(row).findByRole('button', { name: 'Reopen: Write copy' }))
    expect(
      await within(row).findByRole('button', { name: 'Mark done: Write copy' }),
    ).toBeInTheDocument()
    expect(sent).toEqual(['done'])
    release()
    await waitFor(() => expect(row).toHaveAttribute('aria-busy', 'false'))
    expect(sent).toEqual(['done', 'open'])
    expect(within(row).getByRole('button', { name: 'Mark done: Write copy' })).toBeInTheDocument()
  })
})

describe('going back to the project list while it reloads', () => {
  const other = makeProject({ id: '2', name: 'Other' })

  /** Opens a project from the list. After that, the list answers with `later` once released. */
  async function openProject(later: ReturnType<typeof makeProject>[]) {
    const { released, release } = hold()
    let requests = 0
    server.use(
      http.get('*/api/projects', async () => {
        if (++requests === 1) return HttpResponse.json(page([makeProject(), other]))
        await released
        return HttpResponse.json(page(later))
      }),
    )
    const { user } = renderApp('/projects')
    await user.click(await screen.findByRole('link', { name: 'Website relaunch' }))
    return { user, release }
  }

  it('does not show a project that was just deleted', async () => {
    server.use(http.delete(`*/api${path}`, () => new HttpResponse(null, { status: 204 })))
    const { user, release } = await openProject([other])
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    await user.click(await screen.findByRole('button', { name: 'Delete project' }))
    expect(await screen.findByRole('status', { name: 'Loading projects' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Website relaunch' })).toBeNull()
    release()
    expect(await screen.findByRole('link', { name: 'Other' })).toBeInTheDocument()
  })

  it('does not show the old name of a project that was just edited', async () => {
    const renamed = makeProject({ name: 'Renamed' })
    server.use(http.patch(`*/api${path}`, () => HttpResponse.json(renamed)))
    const { user, release } = await openProject([renamed, other])
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    await user.type(await screen.findByLabelText('Name'), 'x')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(screen.getByRole('link', { name: 'All projects' }))
    expect(await screen.findByRole('status', { name: 'Loading projects' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Website relaunch' })).toBeNull()
    release()
    expect(await screen.findByRole('link', { name: 'Renamed' })).toBeInTheDocument()
  })

  const completed = makeProject({ status: 'completed' })

  it('does not show the old status after a task change', async () => {
    server.use(http.patch(`${tasksUrl}/:id`, () => HttpResponse.json(makeTask({ status: 'done' }))))
    const { user, release } = await openProject([completed])
    const row = await screen.findByRole('listitem', { name: 'Write copy' })
    await user.click(within(row).getByRole('button', { name: 'Mark done: Write copy' }))
    await waitFor(() => expect(row).toHaveAttribute('aria-busy', 'false'))
    await user.click(screen.getByRole('link', { name: 'All projects' }))
    expect(await screen.findByRole('status', { name: 'Loading projects' })).toBeInTheDocument()
    expect(screen.queryByText('Pending')).toBeNull()
    release()
    expect(await screen.findByText('Completed')).toBeInTheDocument()
  })

  it('shows the new status when the list was requested before the task change ended', async () => {
    const change = hold()
    const oldAnswer = hold()
    let requests = 0
    server.use(
      http.get('*/api/projects', async () => {
        if (++requests > 1) return HttpResponse.json(page([completed]))
        await oldAnswer.released
        return HttpResponse.json(page([makeProject()]))
      }),
      http.patch(`${tasksUrl}/:id`, async () => {
        await change.released
        return HttpResponse.json(makeTask({ status: 'done' }))
      }),
    )
    const { user } = renderApp(path) // not from the list, so none is cached
    await user.click(await screen.findByRole('button', { name: 'Mark done: Write copy' }))
    await user.click(screen.getByRole('link', { name: 'All projects' }))
    await waitFor(() => expect(requests).toBe(1))
    change.release()
    await delay(50)
    oldAnswer.release()
    expect(await screen.findByText('Completed')).toBeInTheDocument()
    expect(screen.queryByText('Pending')).toBeNull()
  })

  it('shows the new status when the task change ends after going back', async () => {
    const change = hold()
    server.use(
      http.patch(`${tasksUrl}/:id`, async () => {
        await change.released
        return HttpResponse.json(makeTask({ status: 'done' }))
      }),
    )
    const { user, release } = await openProject([completed])
    release()
    await user.click(await screen.findByRole('button', { name: 'Mark done: Write copy' }))
    await user.click(screen.getByRole('link', { name: 'All projects' }))
    const [row] = await screen.findAllByRole('listitem')
    expect(row).toHaveTextContent('Website relaunch')
    expect(row).toHaveTextContent('Pending')
    change.release()
    expect(await screen.findByText('Completed')).toBeInTheDocument()
  })
})

describe('dialogs', () => {
  const failure = () =>
    HttpResponse.json({ code: 'internal', message: 'It broke' }, { status: 500 })

  it.each([
    ['/projects', 'New project', 'Create project', 'Creating…', 'Name', 'post', '*/api/projects'],
    [path, 'Edit', 'Save changes', 'Saving…', 'Name', 'patch', `*/api${path}`],
    [path, 'Add task', 'Add task', 'Adding…', 'Description', 'post', tasksUrl],
    [
      path,
      'Edit task: Write copy',
      'Save changes',
      'Saving…',
      'Description',
      'patch',
      `${tasksUrl}/:id`,
    ],
  ] as const)(
    'at %s, "%s" shows progress and stays open until the save ends',
    async (url, opener, submit, progress, field, method, endpoint) => {
      const { released, release } = hold()
      server.use(
        http[method](endpoint, async () => {
          await released
          return failure()
        }),
      )
      const { user } = renderApp(url)
      await user.click(await screen.findByRole('button', { name: opener }))
      const dialog = await screen.findByRole('dialog')
      const input = within(dialog).getByLabelText(field)
      await user.type(input, 'x')
      await user.click(within(dialog).getByRole('button', { name: submit }))

      expect(await within(dialog).findByRole('button', { name: progress })).toBeDisabled()
      expect(input).toHaveAttribute('readonly')
      expect(within(dialog).queryByRole('button', { name: 'Close' })).toBeNull()
      await user.keyboard('{Escape}')
      expect(dialog).toBeInTheDocument()

      release()
      expect(await within(dialog).findByRole('button', { name: submit })).toBeEnabled()
      expect(within(dialog).getByRole('alert')).toBeInTheDocument()
      expect(input).not.toHaveAttribute('readonly')
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    },
  )

  it.each([
    ['Delete', 'Delete project', `*/api${path}`],
    ['Delete task: Write copy', 'Delete task', `${tasksUrl}/:id`],
  ])(
    '"%s" shows progress and stays open until the delete ends',
    async (opener, confirm, endpoint) => {
      const { released, release } = hold()
      server.use(
        http.delete(endpoint, async () => {
          await released
          return failure()
        }),
      )
      const { user } = renderApp(path)
      await user.click(await screen.findByRole('button', { name: opener }))
      const dialog = await screen.findByRole('alertdialog')
      await user.click(within(dialog).getByRole('button', { name: confirm }))

      expect(await within(dialog).findByRole('button', { name: 'Deleting…' })).toBeDisabled()
      expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled()
      await user.keyboard('{Escape}')
      expect(dialog).toBeInTheDocument()

      release()
      expect(await within(dialog).findByRole('button', { name: confirm })).toBeEnabled()
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    },
  )
})

describe('a save that times out', () => {
  beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }))
  afterEach(() => void vi.useRealTimers())

  it('unlocks the dialog, warns, and refreshes the list to show what happened', async () => {
    let tasks = [makeTask()]
    server.use(
      http.get(tasksUrl, () => HttpResponse.json(page(tasks))),
      http.post(tasksUrl, async () => {
        tasks = [makeTask({ id: '2', description: 'Buy domain' }), ...tasks]
        await delay('infinite')
      }),
    )
    const { user } = renderApp(path)
    await screen.findByRole('listitem', { name: 'Write copy' })
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Description'), 'Buy domain')
    await user.click(within(dialog).getByRole('button', { name: 'Add task' }))
    await within(dialog).findByRole('button', { name: 'Adding…' })
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT)

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('may still have been made')
    expect(within(dialog).getByRole('button', { name: 'Add task' })).toBeEnabled()
    // Hidden from assistive technology while the dialog is open.
    expect(
      await screen.findByRole('listitem', { name: 'Buy domain', hidden: true }),
    ).toBeInTheDocument()
  })
})
