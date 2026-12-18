import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LOCATIONS, fakeApi, seedTask, signIn } from '../../test/fakeApi'
import { renderApp } from '../../test/utils'

const [SEVILLE] = LOCATIONS
const titleButton = (title) => screen.getByRole('button', { name: new RegExp(`^${title}`) })

async function renderDashboard() {
  renderApp()
  await screen.findByRole('button', { name: 'Log out' })
}

describe('task description', () => {
  let pablo

  beforeEach(() => {
    pablo = signIn()
  })

  it('is sent, trimmed, from New task and cleared afterwards', async () => {
    const user = userEvent.setup()
    await renderDashboard()
    const form = screen.getByRole('form', { name: 'New task' })

    await user.type(within(form).getByLabelText('Title'), 'Paint the fence')
    await user.type(within(form).getByLabelText('Description (optional)'), '  Two coats  ')
    await user.click(within(form).getByRole('button', { name: 'Add task' }))

    await screen.findByText('Paint the fence')
    expect(fakeApi.tasks[0].description).toBe('Two coats')
    expect(within(form).getByLabelText('Description (optional)')).toHaveValue('')
  })

  it('can be changed in the inline edit', async () => {
    const user = userEvent.setup()
    seedTask(pablo, { title: 'Paint the fence', description: 'Two coats' })
    await renderDashboard()

    await user.click(await screen.findByRole('button', { name: 'Edit "Paint the fence"' }))
    const description = screen.getByLabelText('Task description')
    expect(description).toHaveValue('Two coats')
    await user.clear(description)
    await user.type(description, 'Three coats')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(fakeApi.tasks[0].description).toBe('Three coats'))
  })

  it('is marked with 📝 in the list, only when there is one', async () => {
    seedTask(pablo, { title: 'Paint the fence', description: 'Two coats' })
    seedTask(pablo, { title: 'Tidy the garage' })
    await renderDashboard()

    // The 📝 is decorative (hidden from screen readers); they hear "…, has a description".
    const marked = await screen.findByRole('button', {
      name: 'Paint the fence, has a description',
    })
    expect(marked).toHaveTextContent('📝')
    const plain = screen.getByRole('button', { name: 'Tidy the garage' })
    expect(plain).not.toHaveTextContent('📝')
  })
})

describe('task details modal', () => {
  let pablo

  beforeEach(() => {
    pablo = signIn()
  })

  it("shows every field of an outdoor task, with that day's weather and rain tag", async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(`todo-weather.location.${pablo.id}`, JSON.stringify(SEVILLE))
    seedTask(pablo, {
      title: 'Paint the fence',
      description: 'Two coats.\nBuy blue paint first.',
      priority: 'HIGH',
      is_outdoor: true,
      due_date: '2026-11-15', // 60% rain in the fake forecast
    })
    await renderDashboard()
    await screen.findByText('Rain likely · 60%') // forecast loaded

    await user.click(titleButton('Paint the fence'))

    const dialog = screen.getByRole('dialog', { name: 'Paint the fence' })
    expect(dialog).toHaveTextContent('Two coats. Buy blue paint first.')
    expect(within(dialog).getByText('High')).toBeInTheDocument()
    expect(dialog).toHaveTextContent('Status')
    expect(dialog).toHaveTextContent('Open')
    expect(dialog).toHaveTextContent('Sunday 15 November')
    expect(within(dialog).getByText('Outdoor')).toBeInTheDocument()
    expect(dialog).toHaveTextContent('Weather that day in Seville')
    expect(within(dialog).getByText('Rain likely · 60%')).toBeInTheDocument()
    expect(dialog).toHaveTextContent('10 Nov 2026') // created / updated
  })

  it('shows "–" without a % sign when the forecast has no rain chance', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(`todo-weather.location.${pablo.id}`, JSON.stringify(SEVILLE))
    seedTask(pablo, { title: 'Wash the car', is_outdoor: true, due_date: '2026-11-16' })
    await renderDashboard()

    await user.click(await screen.findByRole('button', { name: /^Wash the car/ }))

    const dialog = screen.getByRole('dialog', { name: 'Wash the car' })
    await within(dialog).findByText('Weather that day in Seville') // forecast loaded
    expect(dialog).toHaveTextContent('💧 –')
    expect(dialog).not.toHaveTextContent('–%')
  })

  it('shows a done indoor task without description, due date or weather', async () => {
    const user = userEvent.setup()
    seedTask(pablo, { title: 'Tidy the garage', is_completed: true })
    await renderDashboard()

    await user.click(await screen.findByRole('button', { name: 'Tidy the garage' }))

    const dialog = screen.getByRole('dialog', { name: 'Tidy the garage' })
    expect(dialog).toHaveTextContent('No description')
    expect(dialog).toHaveTextContent('Done · 10 Nov 2026')
    expect(dialog).toHaveTextContent('No due date')
    expect(dialog).toHaveTextContent('Indoor')
    expect(dialog).not.toHaveTextContent('Weather that day')
  })

  it('closes with Esc, the Close button, the × and a click on the backdrop', async () => {
    const user = userEvent.setup()
    seedTask(pablo, { title: 'Tidy the garage' })
    await renderDashboard()
    const open = async () => {
      await user.click(await screen.findByRole('button', { name: 'Tidy the garage' }))
      return screen.getByRole('dialog', { name: 'Tidy the garage' })
    }
    const expectClosed = () => expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await open()
    await user.keyboard('{Escape}')
    expectClosed()

    // The × and the footer button are both named "Close": the × comes first.
    const closeButtons = async () => within(await open()).getAllByRole('button', { name: 'Close' })

    await user.click((await closeButtons())[1]) // footer "Close"
    expectClosed()

    await user.click((await closeButtons())[0]) // ×
    expectClosed()

    await user.click(await open()) // a click on the dialog itself = the dark backdrop
    expectClosed()
  })

  it("uses the browser's showModal() and close event when available", async () => {
    // jsdom has no <dialog> API: stand in for what browsers do (open as a modal; close() fires
    // a `close` event), so the real-browser path is tested too.
    const dialogProto = Object.getPrototypeOf(document.createElement('dialog'))
    const showModal = vi.fn(function () {
      this.setAttribute('open', '')
    })
    dialogProto.showModal = showModal
    dialogProto.close = function () {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
    try {
      const user = userEvent.setup()
      seedTask(pablo, { title: 'Tidy the garage' })
      await renderDashboard()

      await user.click(await screen.findByRole('button', { name: 'Tidy the garage' }))
      expect(showModal).toHaveBeenCalledTimes(1)
      const dialog = screen.getByRole('dialog', { name: 'Tidy the garage' })

      await user.click(within(dialog).getAllByRole('button', { name: 'Close' })[1])
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    } finally {
      delete dialogProto.showModal
      delete dialogProto.close
    }
  })
})
