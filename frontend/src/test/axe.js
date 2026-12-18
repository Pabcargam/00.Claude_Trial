import axe from 'axe-core'

/**
 * Runs the axe accessibility checks on what is rendered and fails with a readable list.
 * Colour contrast is off here: jsdom doesn't compute colours. The Playwright scan
 * (e2e/a11y.e2e.js) checks contrast in a real browser.
 */
export async function expectNoA11yViolations(context = document.body) {
  const { violations } = await axe.run(context, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] },
    rules: { 'color-contrast': { enabled: false } },
  })
  const report = violations.flatMap((v) =>
    v.nodes.map((node) => `${v.id}: ${v.help} → ${node.target.join(' ')}`),
  )
  expect(report).toEqual([])
}
