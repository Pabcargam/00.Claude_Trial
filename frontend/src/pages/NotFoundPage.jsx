import { Link, useLocation } from 'react-router'
import styles from './AuthPage.module.css'

/** Any unknown URL: say so (and which one), with a way back, instead of silently redirecting. */
export default function NotFoundPage() {
  const { pathname } = useLocation()

  return (
    <main className={styles.page}>
      <section className={styles.card} aria-labelledby="not-found-heading">
        <h1 id="not-found-heading">
          <span aria-hidden="true">🧭 </span>Page not found
        </h1>
        <p className={styles.switch}>
          There&apos;s nothing at <code>{pathname}</code>.
        </p>
        {/* "/" shows your tasks, or the login page when you're signed out. */}
        <Link to="/" className={styles.homeLink}>
          Go to your tasks
        </Link>
      </section>
    </main>
  )
}
