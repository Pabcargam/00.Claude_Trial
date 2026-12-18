import { useEffect, useId, useRef } from 'react'
import { degrees, weatherEmoji } from '../weather/format'
import { formatDateTime, longDate, relativeDay } from './dates'
import { OutdoorBadge, PriorityBadge, RainTag } from './TaskTags'
import styles from './Tasks.module.css'

/**
 * Everything about one task, in a modal: an HTML <dialog> (not a browser pop-up like confirm()),
 * so focus stays inside, Esc closes it and focus returns to the task. Read-only: editing,
 * completing and deleting stay in the task's row. Uses the same tags and colours as the list.
 *
 * `weather` (optional): { place, day, rain } for an outdoor task due on a forecast day.
 */
export default function TaskDetails({ task, weather, onClose }) {
  const ref = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    // Real browsers have showModal(); test environments (jsdom) don't, so fall back to `open`.
    if (dialog.showModal) dialog.showModal()
    else dialog.setAttribute('open', '')
  }, [])

  // close() fires the dialog's `close` event, which calls onClose; without it, call it directly.
  const close = () => (ref.current.close ? ref.current.close() : onClose())

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onKeyDown={(event) => event.key === 'Escape' && close()}
      // A click on the dark backdrop lands on the <dialog> element itself.
      onClick={(event) => event.target === ref.current && close()}
    >
      <div className={styles.dialogHeader}>
        <h2 id={titleId}>{task.title}</h2>
        {/* Focus starts on × in every browser (showModal does this too), so Esc always works. */}
        <button
          type="button"
          className={styles.dialogClose}
          aria-label="Close"
          autoFocus
          onClick={close}
        >
          ×
        </button>
      </div>

      <p className={task.description ? styles.description : styles.noDescription}>
        <span className={styles.descriptionIcon} aria-hidden="true">
          📝
        </span>
        {task.description || 'No description'}
      </p>

      <dl className={styles.details}>
        <Detail icon="🏷️" label="Priority">
          <PriorityBadge priority={task.priority} />
        </Detail>
        <Detail icon={task.is_completed ? '✅' : '⭕'} label="Status">
          {task.is_completed
            ? `Done${task.completed_at ? ` · ${formatDateTime(task.completed_at)}` : ''}`
            : 'Open'}
        </Detail>
        <Detail icon="📅" label="Due">
          {task.due_date
            ? `${longDate(task.due_date)} · ${relativeDay(task.due_date)}`
            : 'No due date'}
        </Detail>
        <Detail icon={task.is_outdoor ? '🌤' : '🏠'} label="Where">
          {task.is_outdoor ? <OutdoorBadge /> : 'Indoor'}
        </Detail>
        {weather && (
          <Detail
            icon={weatherEmoji(weather.day.icon)}
            label={`Weather that day in ${weather.place}`}
            wide
          >
            <span className={styles.weatherLine}>
              {weather.day.description} · {degrees(weather.day.temperature_max)} /{' '}
              {degrees(weather.day.temperature_min)} · 💧{' '}
              {weather.day.precipitation_probability ?? '–'}%
              {weather.rain && <RainTag {...weather.rain} />}
            </span>
          </Detail>
        )}
        <Detail icon="🕒" label="Created">
          {formatDateTime(task.created_at)}
        </Detail>
        <Detail icon="✏️" label="Last updated">
          {formatDateTime(task.updated_at)}
        </Detail>
      </dl>

      <div className={styles.dialogFooter}>
        <button type="button" onClick={close}>
          Close
        </button>
      </div>
    </dialog>
  )
}

function Detail({ icon, label, wide = false, children }) {
  return (
    <div className={wide ? `${styles.detail} ${styles.detailWide}` : styles.detail}>
      <dt>
        <span aria-hidden="true">{icon}</span> {label}
      </dt>
      <dd>{children}</dd>
    </div>
  )
}
