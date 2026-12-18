import { formatDate, formatDateTime, longDate, relativeDay } from './dates'

describe('task dates', () => {
  const today = new Date(2026, 10, 19, 15, 30) // 19 Nov 2026, afternoon (local time)

  it.each([
    ['2026-11-19', 'today'],
    ['2026-11-20', 'tomorrow'],
    ['2026-11-18', 'yesterday'],
    ['2026-11-22', 'in 3 days'],
    ['2026-11-16', '3 days ago'],
  ])('%s is %s', (date, expected) => {
    expect(relativeDay(date, today)).toBe(expected)
  })

  it('spells out a calendar date without shifting the day', () => {
    expect(longDate('2026-11-21')).toBe('Saturday 21 November')
    expect(longDate('2027-01-01')).toBe('Friday 1 January')
    expect(formatDate('2026-11-21')).toMatch(/21/)
  })

  it('formats API timestamps in local time', () => {
    expect(formatDateTime('2026-11-19T10:42:00')).toBe('19 Nov 2026, 10:42')
  })
})
