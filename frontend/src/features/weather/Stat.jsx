/** "💧 40%" on screen, "Rain chance 40%" for screen readers. Used by the day rows and the hourly tiles. */
export default function Stat({ emoji, label, children }) {
  return (
    <span>
      <span aria-hidden="true">{emoji} </span>
      <span className="visually-hidden">{label} </span>
      {children}
    </span>
  )
}
