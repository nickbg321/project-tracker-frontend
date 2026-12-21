import { act, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '@/test/server'
import { makeProject, page, PROJECT_ID, renderApp } from '@/test/utils'

it('lists projects and asks for the page in the URL', async () => {
  let offset: string | null = null
  server.use(
    http.get('*/api/projects', ({ request }) => {
      offset = new URL(request.url).searchParams.get('offset')
      return HttpResponse.json(page([makeProject()], 20000, 20))
    }),
  )
  renderApp('/projects?page=2')
  const link = await screen.findByRole('link', { name: 'Website relaunch' })
  expect(link).toHaveAttribute('href', `/projects/${PROJECT_ID}`)
  expect(offset).toBe('20')
  expect(screen.getByText('21–40 of 20,000')).toBeInTheDocument()
})

it('shows only the name of a project without a description', async () => {
  const projects = [makeProject(), makeProject({ id: 'b', name: 'Bare', description: '' })]
  server.use(http.get('*/api/projects', () => HttpResponse.json(page(projects))))
  renderApp('/projects')
  const [described, bare] = await screen.findAllByRole('listitem')
  expect(described).toHaveTextContent('New marketing site')
  expect(within(bare!).queryByRole('paragraph')).not.toBeInTheDocument()
  expect(bare).not.toHaveTextContent('No description')
})

it('shows the status of each project', async () => {
  const projects = [makeProject(), makeProject({ id: 'b', name: 'Shop', status: 'completed' })]
  server.use(http.get('*/api/projects', () => HttpResponse.json(page(projects))))
  renderApp('/projects')
  const [pending, completed] = await screen.findAllByRole('listitem')
  expect(pending).toHaveTextContent('Pending')
  expect(completed).toHaveTextContent('Completed')
})

it('goes to a page by its number and marks the current one', async () => {
  server.use(
    http.get('*/api/projects', ({ request }) => {
      const offset = Number(new URL(request.url).searchParams.get('offset'))
      return HttpResponse.json(page([makeProject()], 20000, offset))
    }),
  )
  const { router, user } = renderApp('/projects')
  expect(await screen.findByRole('link', { name: 'Page 1' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await user.click(screen.getByRole('link', { name: 'Page 1,000' }))
  expect(await screen.findByText('19,981–20,000 of 20,000')).toBeInTheDocument()
  expect(router.state.location.search).toEqual({ page: 1000 })
  expect(screen.getByRole('link', { name: 'Page 1,000' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: 'Page 1' })).not.toHaveAttribute('aria-current')
})

it('moves to the last page that exists', async () => {
  server.use(
    http.get('*/api/projects', ({ request }) => {
      const offset = Number(new URL(request.url).searchParams.get('offset'))
      return HttpResponse.json(page(offset < 21 ? [makeProject()] : [], 21, offset))
    }),
  )
  const { router } = renderApp('/projects?page=9')
  await screen.findByRole('link', { name: 'Website relaunch' })
  expect(router.state.location.search).toEqual({ page: 2 })
})

it('shows an error and retries', async () => {
  let up = false
  server.use(
    http.get('*/api/projects', () =>
      up ? HttpResponse.json(page([makeProject()])) : new HttpResponse('down', { status: 502 }),
    ),
  )
  const { user } = renderApp('/projects')
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server')
  up = true
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('link', { name: 'Website relaunch' })).toBeInTheDocument()
})

it('creates a project, showing problems beside the name', async () => {
  const bodies: unknown[] = []
  server.use(
    http.get('*/api/projects', () => HttpResponse.json(page([]))),
    http.get('*/api/projects/:id', () => HttpResponse.json(makeProject())),
    http.get('*/api/projects/:id/tasks', () => HttpResponse.json(page([]))),
    http.post('*/api/projects', async ({ request }) => {
      bodies.push(await request.json())
      return bodies.length === 1
        ? HttpResponse.json({ code: 'project_name_taken', message: 'taken' }, { status: 409 })
        : HttpResponse.json(makeProject(), { status: 201 })
    }),
  )
  const { router, user } = renderApp('/projects')
  await screen.findByText('No projects yet')
  await user.click(screen.getAllByRole('button', { name: 'New project' })[0]!)
  const dialog = await screen.findByRole('dialog')
  const name = within(dialog).getByLabelText('Name')
  const submit = within(dialog).getByRole('button', { name: 'Create project' })

  await user.type(name, '   ')
  await user.click(submit)
  expect(name).toHaveAccessibleDescription('Enter a name')
  expect(bodies).toEqual([])

  await user.type(name, 'Website relaunch')
  await user.click(submit)
  await waitFor(() =>
    expect(name).toHaveAccessibleDescription('Another project already has this name'),
  )
  expect(name).toBeInvalid()

  await user.click(submit)
  await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${PROJECT_ID}`))
  expect(bodies[1]).toEqual({ name: 'Website relaunch', description: '' })
})

describe('search', () => {
  let queries: Record<string, string>[]

  beforeEach(() => {
    queries = []
    server.use(
      http.get('*/api/projects', ({ request }) => {
        const params = new URL(request.url).searchParams
        queries.push(Object.fromEntries(params))
        const items = params.get('q') === 'nothing' ? [] : [makeProject()]
        return HttpResponse.json(page(items, items.length * 50, Number(params.get('offset'))))
      }),
    )
  })

  it('searches once typing stops, from page 1, without adding history', async () => {
    const { router, user } = renderApp('/projects?page=2')
    await user.type(await screen.findByRole('searchbox', { name: 'Search projects' }), ' relaunch ')
    await waitFor(() => expect(router.state.location.search).toEqual({ q: 'relaunch' }))
    await waitFor(() =>
      expect(queries).toEqual([
        { limit: '20', offset: '20' },
        { limit: '20', offset: '0', q: 'relaunch' },
      ]),
    )
    expect(router.history.length).toBe(1)
  })

  it('reads the text from the URL and keeps it while paging', async () => {
    const { router, user } = renderApp('/projects?q=123')
    expect(await screen.findByRole('searchbox')).toHaveValue('123')
    await user.click(await screen.findByRole('link', { name: 'Page 2' }))
    await waitFor(() => expect(router.state.location.search).toEqual({ q: '123', page: 2 }))
    await waitFor(() => expect(queries.at(-1)).toEqual({ limit: '20', offset: '20', q: '123' }))
  })

  it('says when nothing matches, and clears the search', async () => {
    const { router, user } = renderApp('/projects?q=nothing')
    expect(await screen.findByText('No projects match your search')).toBeInTheDocument()
    expect(screen.queryByText('No projects yet')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(await screen.findByRole('link', { name: 'Website relaunch' })).toBeInTheDocument()
    expect(router.state.location.search).toEqual({})
    expect(screen.getByRole('searchbox')).toHaveValue('')
    expect(screen.getByRole('searchbox')).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument()
  })

  it('keeps what is typed while an earlier search arrives', async () => {
    const { router, user } = renderApp('/projects')
    const box = await screen.findByRole('searchbox')
    await user.type(box, 'web')
    await waitFor(() => expect(router.state.location.search).toEqual({ q: 'web' }))
    await user.type(box, 'site r')
    expect(box).toHaveValue('website r')
    await waitFor(() => expect(router.state.location.search).toEqual({ q: 'website r' }))
    expect(box).toHaveValue('website r')
  })

  it('follows Back and Forward', async () => {
    const { router, user } = renderApp('/projects')
    const box = await screen.findByRole('searchbox')
    await user.type(box, 'web')
    await waitFor(() => expect(router.state.location.search).toEqual({ q: 'web' }))
    await act(() => router.navigate({ to: '/projects', search: {} }))
    await waitFor(() => expect(box).toHaveValue(''))
    act(() => router.history.back())
    await waitFor(() => expect(box).toHaveValue('web'))
  })
})

describe('status filter', () => {
  let queries: Record<string, string>[]
  let total: number

  beforeEach(() => {
    queries = []
    total = 50
    server.use(
      http.get('*/api/projects', ({ request }) => {
        const params = Object.fromEntries(new URL(request.url).searchParams)
        queries.push(params)
        const offset = Number(params.offset)
        return HttpResponse.json(page(offset < total ? [makeProject()] : [], total, offset))
      }),
    )
  })

  async function choose(user: UserEvent, name: string) {
    await user.click(await screen.findByRole('button', { name: /^Filter/ }))
    await user.click(await screen.findByRole('menuitemradio', { name }))
  }

  it('starts at page 1, keeps the search, and is named on the button', async () => {
    const { router, user } = renderApp('/projects?page=2&q=web')
    await choose(user, 'Completed')
    expect(await screen.findByRole('button', { name: 'Filter: Completed' })).toBeInTheDocument()
    expect(router.state.location.search).toEqual({ q: 'web', status: 'completed' })
    await waitFor(() =>
      expect(queries.at(-1)).toEqual({ limit: '20', offset: '0', q: 'web', status: 'completed' }),
    )
    await choose(user, 'All')
    expect(await screen.findByRole('button', { name: 'Filter' })).toBeInTheDocument()
    expect(router.state.location.search).toEqual({ q: 'web' })
  })

  it('stays while searching and paging', async () => {
    const { router, user } = renderApp('/projects?status=completed')
    await user.type(await screen.findByRole('searchbox'), 'web')
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ q: 'web', status: 'completed' }),
    )
    await user.click(await screen.findByRole('link', { name: 'Page 2' }))
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ q: 'web', status: 'completed', page: 2 }),
    )
  })

  it.each(['?status=completed', '?status=completed&q=web'])(
    'says when nothing matches %s',
    async (search) => {
      total = 0
      renderApp(`/projects${search}`)
      expect(await screen.findByText('No projects match these filters')).toBeInTheDocument()
      expect(screen.queryByText('No projects yet')).not.toBeInTheDocument()
    },
  )

  it('stays when moving to the last page that exists', async () => {
    total = 21
    const { router } = renderApp('/projects?status=completed&page=9')
    await screen.findByRole('link', { name: 'Website relaunch' })
    expect(router.state.location.search).toEqual({ status: 'completed', page: 2 })
  })

  it('ignores an unknown status in the URL', async () => {
    renderApp('/projects?status=done')
    await screen.findByRole('link', { name: 'Website relaunch' })
    expect(screen.getByRole('button', { name: 'Filter' })).toBeInTheDocument()
    expect(queries).toEqual([{ limit: '20', offset: '0' }])
  })
})
