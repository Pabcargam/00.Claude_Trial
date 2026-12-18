// The task tags, shared by the list row and the details modal so both always look the same.
import { RAIN_LEVELS } from '../weather/rain'
import { priorityLabel } from './priority'
import styles from './Tasks.module.css'

/** Priority pill in its colour: Low grey, Medium blue, High amber, Urgent red. */
export function PriorityBadge({ priority }) {
  return (
    <span className={`${styles.badge} ${styles[priority.toLowerCase()]}`}>
      {priorityLabel(priority)}
    </span>
  )
}

/** The teal "🌤 Outdoor" pill. */
export function OutdoorBadge() {
  return (
    <span className={styles.outdoorBadge}>
      <span aria-hidden="true">🌤</span> Outdoor
    </span>
  )
}

const RAIN_CLASS = { possible: styles.rainPossible, likely: styles.rainLikely }

/** Rain warning for an outdoor task's due date: level word + chance, never colour alone. */
export function RainTag({ level, probability }) {
  const { label, emoji } = RAIN_LEVELS[level]
  return (
    <span
      className={`${styles.rainTag} ${RAIN_CLASS[level]}`}
      title={`${label} on the due date (${probability}% chance)`}
    >
      <span aria-hidden="true">{emoji}</span> {label} · {probability}%
    </span>
  )
}
