// Accessibility scan (axe) in a real browser, in light and dark mode. Unlike the unit-test scan
// (src/a11y.test.jsx) it sees the real CSS, so it also checks colour contrast.
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

async function expectNoViolations(page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  // axe's own message says what is wrong, e.g. the colours and ratio for a contrast problem.
  const report = violations.flatMap((v) =>
    v.nodes.map((node) => `${v.id} → ${node.target.join(' ')}: ${node.any[0]?.message ?? v.help}`),
  )
  expect(report).toEqual([])
}

for (const colorScheme of ['light', 'dark']) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme })

    test('login, register and not-found pages', async ({ page }) => {
      for (const [path, heading] of [
        ['/login', 'Log in'],
        ['/register', 'Create your account'],
        ['/does/not/exist', 'Page not found'],
      ]) {
        await page.goto(path)
        await expect(page.getByRole('heading', { name: heading })).toBeVisible()
        await expectNoViolations(page)
      }
    })

    test('dashboard, 24-hour card and task details', async ({ page }) => {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      await page.goto('/register')
      await page.getByLabel('First name (optional)').fill('Axe')
      await page.getByLabel('Email').fill(`axe-${colorScheme}-${Date.now()}@example.test`)
      // Random and unrelated to the email: Django rejects passwords similar to it.
      await page.getByLabel('Password').fill(`Qz-${crypto.randomUUID()}`)
      await page.getByRole('button', { name: 'Create account' }).click()
      await expect(page.getByText('Signed in as')).toBeVisible()

      const form = page.getByRole('form', { name: 'New task' })
      await form.getByLabel('Title').fill('Paint the fence')
      await form.getByLabel('Description (optional)').fill('Two coats')
      await form.getByLabel('Priority').selectOption('URGENT')
      await form.getByLabel('Due date').fill(tomorrow)
      await form.getByLabel('Outdoor').check()
      await form.getByRole('button', { name: 'Add task' }).click()
      await expect(page.getByRole('heading', { name: 'Your tasks (1)' })).toBeVisible()

      await page.getByRole('combobox', { name: 'Search a location' }).fill('Madrid')
      await page
        .getByRole('listbox', { name: 'Locations' })
        .getByRole('option', { name: /^Madrid, Spain/ })
        .first()
        .click()
      await page.getByRole('button', { name: '1 week' }).click()
      await expect(
        page.getByRole('list', { name: 'Daily forecast' }).getByRole('button'),
      ).toHaveCount(7)
      await expectNoViolations(page)

      await page.getByRole('list', { name: 'Daily forecast' }).getByRole('button').nth(1).click()
      await expect(
        page.getByRole('list', { name: 'Hourly forecast' }).getByRole('listitem'),
      ).toHaveCount(24)
      await expectNoViolations(page)

      await page.getByRole('button', { name: /^Paint the fence/ }).click()
      await expect(page.getByRole('dialog', { name: 'Paint the fence' })).toBeVisible()
      await expectNoViolations(page)
    })
  })
}
