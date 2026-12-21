import { expect, test } from '@playwright/test'

test('uses the chosen theme, or follows the system on auto', async ({ page }) => {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) => route.abort(),
  )
  const html = page.locator('html')
  const option = (name: string) => page.getByRole('menuitemradio', { name })
  const openMenu = () => page.getByRole('button', { name: 'Theme' }).click()

  // Auto is the default and follows the system while the page is open.
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/projects')
  await openMenu()
  await expect(option('Auto')).toBeChecked()
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(html).toHaveClass('dark')

  // A chosen theme stays when the system changes and after a reload, even if it matched the
  // system when it was chosen.
  await option('Dark').click()
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(html).toHaveClass('dark')
  await page.reload()
  await expect(html).toHaveClass('dark')
  await openMenu()
  await expect(option('Dark')).toBeChecked()
  await option('Light').click()
  await expect(html).not.toHaveClass('dark')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(html).not.toHaveClass('dark')

  // Auto applies the system theme at once and follows it again.
  await openMenu()
  await option('Auto').click()
  await expect(html).toHaveClass('dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(html).not.toHaveClass('dark')
})

test('create, use and delete a project', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(message.text())
  })
  const name = `E2E ${crypto.randomUUID()}`

  await page.goto('/')
  await page.getByRole('button', { name: 'New project' }).click()
  await page.getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(page.getByRole('heading', { name })).toBeVisible()

  try {
    await page.getByRole('link', { name: 'All projects' }).click()
    await page.getByRole('searchbox', { name: 'Search projects' }).fill(name.toUpperCase())
    await expect(page.getByRole('listitem')).toHaveCount(1)
    await page.reload()
    await page.getByRole('link', { name }).click()

    await page.getByRole('button', { name: 'Add task' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Description').fill('Write copy')
    await dialog.getByLabel('Due date').fill('2020-01-31')
    await dialog.getByRole('button', { name: 'Add task' }).click()
    const task = page.getByRole('listitem', { name: 'Write copy' })
    await expect(task).toContainText('31 Jan 2020')
    await expect(task).toContainText('Overdue')

    const search = page.getByRole('searchbox', { name: 'Search tasks' })
    await search.fill('nothing like this')
    await expect(page.getByText('No tasks match these filters')).toBeVisible()
    await search.fill('COPY')
    await expect(task).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).click()

    await page.getByRole('button', { name: 'Edit task: Write copy' }).click()
    await page.getByRole('dialog').getByLabel('Due date').fill('')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(task).not.toContainText('2020')

    await page.getByRole('button', { name: 'Mark done: Write copy' }).click()
    await page.getByRole('button', { name: 'Filter' }).click()
    await page.getByRole('menuitemradio', { name: 'Done' }).click()
    await expect(page.getByRole('button', { name: 'Filter: Done' })).toBeVisible()
    await expect(page.getByText('Completed', { exact: true })).toBeVisible()

    await page.getByRole('link', { name: 'All projects' }).click()
    await page.getByRole('searchbox', { name: 'Search projects' }).fill(name)
    await page.getByRole('button', { name: 'Filter' }).click()
    await page.getByRole('menuitemradio', { name: 'Pending' }).click()
    await expect(page.getByText('No projects match these filters')).toBeVisible()
    await page.getByRole('button', { name: 'Filter: Pending' }).click()
    await page.getByRole('menuitemradio', { name: 'Completed' }).click()
    await expect(page.getByRole('listitem')).toHaveCount(1)
    await page.getByRole('link', { name }).click()
    await page.getByRole('button', { name: 'Filter' }).click()
    await page.getByRole('menuitemradio', { name: 'Done' }).click()
    await expect(task).toBeVisible()
    await page.reload()
    await expect(task).toBeVisible()

    await page.getByRole('button', { name: 'Delete task: Write copy' }).click()
    await page.getByRole('button', { name: 'Delete task', exact: true }).click()
    await expect(page.getByText('No tasks match these filters')).toBeVisible()
  } finally {
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await page.getByRole('button', { name: 'Delete project' }).click()
    await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible()
  }
  await expect(page.getByRole('link', { name })).toHaveCount(0)
  expect(problems).toEqual([])
})
