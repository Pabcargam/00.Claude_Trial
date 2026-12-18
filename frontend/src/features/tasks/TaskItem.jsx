import { useState } from 'react'
import { PencilIcon, TrashIcon } from '../../components/icons'
import { formatDate } from './dates'
import { PRIORITIES } from './priority'
import TaskDetails from './TaskDetails'
import { OutdoorBadge, PriorityBadge, RainTag } from './TaskTags'
import styles from './Tasks.module.css'
import { useDeleteTask, useUpdateTask } from './useTasks'

function draftFrom(task) {
  return {
    title: task.title,
    description: task.description ?? '',
    priority: task.priority,
    due_date: task.due_date ?? '',
    is_outdoor: task.is_outdoor,
  }
}

/**
 * `rain`: { level, probability } when this outdoor task is due on a rainy day.
 * `weather`: { place, day } when it's an outdoor task due on a forecast day (for the details modal).
 */
export default function TaskItem({ task, rain, weather }) {
  // 'view' | 'edit' | 'confirm-delete'. The delete confirmation is in-app on purpose:
  // native window.confirm() can be blocked or auto-dismissed by the browser.
  const [mode, setMode] = useState('view')
  const [showDetails, setShowDetails] = useState(false)
  const [draft, setDraft] = useState(() => draftFrom(task))
  const updateTask = useUpdateTask()
  const deleteTask = useDeleteTask()
  const busy = updateTask.isPending || deleteTask.isPending

  const setField = (field) => (event) => {
    const { type, checked, value } = event.target
    setDraft({ ...draft, [field]: type === 'checkbox' ? checked : value })
  }

  function startEditing() {
    setDraft(draftFrom(task))
    setMode('edit')
  }

  function save(event) {
    event.preventDefault()
    const changes = {
      ...draft,
      title: draft.title.trim(),
      description: draft.description.trim(),
      due_date: draft.due_date || null,
    }
    updateTask.mutate({ id: task.id, changes }, { onSuccess: () => setMode('view') })
  }

  const cancelOnEscape = (event) => event.key === 'Escape' && setMode('view')

  if (mode === 'edit') {
    return (
      <li className={styles.item}>
        <form className={styles.editForm} onSubmit={save} onKeyDown={cancelOnEscape}>
          <input
            className={styles.grow}
            aria-label="Task title"
            maxLength={200}
            autoFocus
            value={draft.title}
            onChange={setField('title')}
          />
          <select aria-label="Task priority" value={draft.priority} onChange={setField('priority')}>
            {PRIORITIES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label="Task due date"
            value={draft.due_date}
            onChange={setField('due_date')}
          />
          <label className={styles.checkLabel}>
            <input
              type="checkbox"
              aria-label="Task outdoor"
              checked={draft.is_outdoor}
              onChange={setField('is_outdoor')}
            />
            <span aria-hidden="true">🌤</span> Outdoor
          </label>
          <textarea
            className={styles.fullRow}
            aria-label="Task description"
            rows={2}
            placeholder="Description (optional)"
            value={draft.description}
            onChange={setField('description')}
          />
          <button type="submit" className="primary" disabled={!draft.title.trim() || busy}>
            Save
          </button>
          <button type="button" onClick={() => setMode('view')}>
            Cancel
          </button>
        </form>
      </li>
    )
  }

  const classes = [
    styles.item,
    task.is_completed && styles.done,
    task.is_outdoor && styles.outdoorItem,
  ]

  return (
    <li className={classes.filter(Boolean).join(' ')}>
      <input
        type="checkbox"
        aria-label={`Mark "${task.title}" as ${task.is_completed ? 'not done' : 'done'}`}
        checked={task.is_completed}
        disabled={busy}
        onChange={() =>
          updateTask.mutate({ id: task.id, changes: { is_completed: !task.is_completed } })
        }
      />
      {/* Only this middle part wraps: tags drop under the title on narrow screens, while the
          action icons keep the same position in every row (outdoor or not). */}
      <div className={styles.main}>
        <div className={styles.text}>
          {/* The title opens the details modal (a real button, so it works from the keyboard). */}
          <button
            type="button"
            className={styles.titleButton}
            aria-haspopup="dialog"
            onClick={() => setShowDetails(true)}
          >
            <span className={styles.title}>{task.title}</span>
            {task.description && (
              <span className={styles.descriptionMark}>
                <span aria-hidden="true"> 📝</span>
                {/* The comma keeps a pause in the accessible name: "…, has a description". */}
                <span className={styles.visuallyHidden}>, has a description</span>
              </span>
            )}
          </button>
          <span className={styles.tags}>
            <PriorityBadge priority={task.priority} />
            {task.due_date && <span className={styles.meta}>Due {formatDate(task.due_date)}</span>}
            {task.is_outdoor && !rain && <OutdoorBadge />}
          </span>
        </div>
        {/* Outdoor + rain warning: stacked in their own column, centred on title and tags. */}
        {rain && (
          <span className={styles.tagStack}>
            <OutdoorBadge />
            <RainTag {...rain} />
          </span>
        )}
      </div>

      <span className={styles.actions}>
        <button
          type="button"
          className={styles.iconButton}
          aria-label={`Edit "${task.title}"`}
          // Completed tasks are read-only: reopen first. Deleting is always allowed.
          title={task.is_completed ? 'Reopen the task to edit it' : 'Edit task'}
          disabled={task.is_completed || busy}
          onClick={startEditing}
        >
          <PencilIcon />
        </button>
        <button
          type="button"
          className={`danger ${styles.iconButton}`}
          aria-label={`Delete "${task.title}"`}
          title="Delete task"
          disabled={busy || mode === 'confirm-delete'}
          onClick={() => setMode('confirm-delete')}
        >
          <TrashIcon />
        </button>
      </span>

      {mode === 'confirm-delete' && (
        <div
          className={styles.confirmRow}
          role="group"
          aria-label={`Confirm deleting "${task.title}"`}
        >
          <span className={styles.confirmText}>Delete this task?</span>
          <button
            type="button"
            className="danger"
            autoFocus
            disabled={busy}
            onKeyDown={cancelOnEscape}
            onClick={() => deleteTask.mutate(task.id)}
          >
            Yes, delete
          </button>
          <button type="button" onKeyDown={cancelOnEscape} onClick={() => setMode('view')}>
            Keep
          </button>
        </div>
      )}

      {showDetails && (
        <TaskDetails
          task={task}
          weather={weather && { ...weather, rain }}
          onClose={() => setShowDetails(false)}
        />
      )}
    </li>
  )
}
