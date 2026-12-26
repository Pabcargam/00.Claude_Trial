// End-to-end smoke tests: a real browser against the running production stack (Nginx -> gunicorn ->
// PostgreSQL/Redis, real Open-Meteo). They prove the pieces work together; the detailed rules are
// covered by the backend and frontend unit tests. Run with: npm run test:e2e (BASE_URL, default :8080).
import { expect, test } from '@playwright/test'

test('unknown visitors land on the login page, and deep links work', async ({ page }) => {
  const response = await page.goto('/')
  // Pages Nginx serves itself carry its security headers.
  expect(response.headers()['x-content-type-options']).toBe('nosniff')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()

  await page.goto('/register') // a reload on an app route must not 404
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
})

test('the API is healthy through Nginx', async ({ request }) => {
  const response = await request.get('/api/v1/health/')
  expect(response.ok()).toBe(true)
  expect(await response.json()).toEqual({ status: 'ok', database: 'ok', cache: 'ok' })
})

test("a new user's full journey: account, tasks, weather, logout", async ({ page }) => {
  const email = `smoke-${Date.now()}@example.test`
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

  await test.step('register and land on the dashboard', async () => {
    await page.goto('/register')
    await page.getByLabel('First name (optional)').fill('Smoke')
    await page.getByLabel('Email').fill(email)
    // Random and unrelated to the email: Django rejects passwords similar to it.
    await page.getByLabel('Password').fill(`Qz-${crypto.randomUUID()}`)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByText('Signed in as')).toContainText('Smoke')
    await expect(page.getByText('API online')).toBeVisible()
  })

  const row = () => page.getByRole('listitem').filter({ hasText: 'Paint the fence' })

  await test.step('add an outdoor task, complete, reopen and delete it', async () => {
    // Scoped to the form: the task list has its own "Filter by priority" select.
    const form = page.getByRole('form', { name: 'New task' })
    await form.getByLabel('Title').fill('Paint the fence')
    await form.getByLabel('Priority').selectOption('HIGH')
    await form.getByLabel('Due date').fill(tomorrow)
    await form.getByLabel('Outdoor').check()
    await form.getByRole('button', { name: 'Add task' }).click()

    await expect(row()).toContainText('High')
    await expect(row()).toContainText('Outdoor')
    await expect(page.getByRole('heading', { name: 'Your tasks (1)' })).toBeVisible()

    // The checkbox follows the server: it flips once the API saved the change and the list
    // reloaded, so click and then wait for the new state (check() expects an instant flip).
    await page.getByRole('checkbox', { name: 'Mark "Paint the fence" as done' }).click()
    const reopen = page.getByRole('checkbox', { name: 'Mark "Paint the fence" as not done' })
    await expect(reopen).toBeChecked()
    await reopen.click()
    await expect(
      page.getByRole('checkbox', { name: 'Mark "Paint the fence" as done' }),
    ).not.toBeChecked()

    await page.getByRole('button', { name: 'Delete "Paint the fence"' }).click()
    await page.getByRole('button', { name: 'Yes, delete' }).click()
    await expect(row()).toHaveCount(0)
    await expect(page.getByText(/No tasks yet/)).toBeVisible()
  })

  await test.step('search a place and read its real forecast', async () => {
    await page.getByRole('combobox', { name: 'Search a location' }).fill('Madrid')
    await page
      .getByRole('listbox', { name: 'Locations' })
      .getByRole('option', { name: /^Madrid, Spain/ })
      .first()
      .click()
    const days = page.getByRole('list', { name: 'Daily forecast' })
    await expect(days.getByRole('button')).toHaveCount(1) // Today

    await page.getByRole('button', { name: '1 week' }).click()
    await expect(days.getByRole('button')).toHaveCount(7)

    await days.getByRole('button').nth(1).click() // Tomorrow
    const hours = page.getByRole('list', { name: 'Hourly forecast' })
    await expect(hours.getByRole('listitem')).toHaveCount(24)
    const later = page.getByRole('button', { name: 'Later hours' })
    await expect(later).toBeEnabled()
    await later.click()
    await expect(page.getByRole('button', { name: 'Earlier hours' })).toBeEnabled()
  })

  await test.step('a reload keeps the session and the place', async () => {
    await page.reload()
    await expect(page.getByText('Signed in as')).toContainText('Smoke')
    await expect(page.getByText('Madrid, Spain')).toBeVisible()
  })

  await test.step('log out and the dashboard is protected again', async () => {
    await page.getByRole('button', { name: 'Log out' }).click()
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
    await page.goto('/')
    await expect(page).toHaveURL(/\/login$/)
  })
})
