// Task dates ("2026-11-21") are calendar dates: parse them as local dates (not UTC midnight),
// so the day never shifts with the viewer's timezone.
function localDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** "2026-11-21" → "21 Nov" */
export function formatDate(isoDate) {
  return localDate(isoDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

/** "2026-11-21" → "Saturday 21 November" */
export function longDate(isoDate) {
  return localDate(isoDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}

/** Days from today: "today", "tomorrow", "yesterday", "in 3 days", "2 days ago". */
export function relativeDay(isoDate, today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const days = Math.round((localDate(isoDate) - start) / (24 * 60 * 60 * 1000))
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days === -1) return 'yesterday'
  return days > 1 ? `in ${days} days` : `${-days} days ago`
}

/** An API timestamp ("2026-11-19T10:42:00Z") in the viewer's time: "19 Nov 2026, 10:42". */
export function formatDateTime(isoDateTime) {
  return new Date(isoDateTime).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
