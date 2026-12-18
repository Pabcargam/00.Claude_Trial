// Accessibility scan (axe) of every screen and state of the app. Structure only (labels, names,
// roles, landmarks...): contrast needs a real browser, see e2e/a11y.e2e.js.
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LOCATIONS, seedTask, signIn } from './test/fakeApi'
import { expectNoA11yViolations } from './test/axe'
import { renderApp } from './test/utils'

const [SEVILLE] = LOCATIONS

describe('accessibility (axe)', () => {
  it.each([
    ['/login', 'Log in'],
    ['/register', 'Create your account'],
    ['/does/not/exist', 'Page not found'],
  ])('%s has no violations', async (route, heading) => {
    renderApp({ route })
    await screen.findByRole('heading', { name: heading })

    await expectNoA11yViolations()
  })

  describe('signed in', () => {
    let user

    beforeEach(async () => {
      user = userEvent.setup()
      const pablo = signIn()
      window.localStorage.setItem(`todo-weather.location.${pablo.id}`, JSON.stringify(SEVILLE))
      seedTask(pablo, {
        title: 'Paint the fence',
        description: 'Two coats',
        priority: 'HIGH',
        is_outdoor: true,
        due_date: '2026-11-15',
      })
      seedTask(pablo, { title: 'Tidy the garage', is_completed: true })
      renderApp()
      await screen.findByText('Rain likely · 60%') // tasks and forecast loaded
    })

    it('the dashboard with tasks and a forecast has no violations', async () => {
      await expectNoA11yViolations()
    })

    it('the 24-hour card has no violations', async () => {
      const days = screen.getByRole('list', { name: 'Daily forecast' })
      await user.click(within(days).getAllByRole('button')[0])
      await screen.findByRole('list', { name: 'Hourly forecast' })

      await expectNoA11yViolations()
    })

    it('the task details modal has no violations', async () => {
      await user.click(screen.getByRole('button', { name: /^Paint the fence/ }))
      await screen.findByRole('dialog', { name: 'Paint the fence' })

      await expectNoA11yViolations()
    })

    it('the inline edit and the delete confirmation have no violations', async () => {
      await user.click(screen.getByRole('button', { name: 'Edit "Paint the fence"' }))
      await screen.findByLabelText('Task description')
      await expectNoA11yViolations()

      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      await user.click(screen.getByRole('button', { name: 'Delete "Tidy the garage"' }))
      await screen.findByRole('group', { name: 'Confirm deleting "Tidy the garage"' })
      await expectNoA11yViolations()
    })
  })
})
