/** "2026-11-21" → "21 Nov". Parsed as a local calendar date (not UTC midnight), so the day never shifts. */
export function formatDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  })
}
