# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> [!TIP]
> 🟢 **STANDARD: reusable in every project.** This part is project-independent. Copy it unchanged into the
> CLAUDE.md of new projects.
>
> **Advice:** instead of copying it, this part can be standardised once in a higher-level CLAUDE.md. Claude Code also
> loads the CLAUDE.md files of the project's parent folders (e.g. `~/Documents/Projects/CLAUDE.md` applies to every
> project under that folder) and `~/.claude/CLAUDE.md` (applies to every project on this machine). Once it lives
> there, remove it from the project files so the rules exist in one place only.

## Working agreement

The user is Pablo (GitHub `Pabcargam`). This section describes how Pablo likes work done and how Claude works with
Pablo. It is project-independent and meant to be reused as-is in future projects.

- Be meticulous: re-read and re-check finished work before reporting it done.
- Every change ships with tests, and the tests are **run**, not just written. Report failures honestly.
- Refactor when it makes the code clearer, but keep refactors separate from feature changes.
- **One commit per logical part.** While working, notice when a part with a single purpose is finished and commit it
  before starting code with a different purpose. Never bundle a whole phase into one code commit plus one docs commit.
  - Example: a phase adding a token store, HTTP interceptors, an auth provider, a CRUD UI and its tests is at least
    three commits: auth/token (store + interceptors + provider, they are all connected), CRUD, tests.
  - Commit messages stay short and describe only that part. Every commit leaves the test suite passing.
  - Tests may get their own commit after the code they cover. Intermediate commits may then dip below the
    coverage gate; it must pass at the tip of the branch (which is what CI checks on the PR).
- **Pablo approves before…** Ask first, say exactly what will happen, and treat each approval as covering only that action.
  Never silently diverge from the agreed design.
  - Architecture or stack changes.
  - New technologies, which are added only when the plan needs them.
  - Every push and every merge (including PR merges), saying which branch goes where.
  - Deleting branches. Merged branches are kept unless Pablo asks to delete them.
- **Ask instead of guessing.** When Claude doesn't know something (a requirement, a preference, a design choice,
  missing information), ask Pablo before deciding it or guessing. Only choices with an obvious, standard convention
  may go ahead without asking, and Claude says which option it picked.
- Pablo is experienced in backend and DevOps (Django, Docker, Kubernetes, CI/CD), so skip the basics there. Pablo is
  learning Claude Code, so briefly explaining Claude Code features or workflows when they come up is useful.
- **Keep docs up to date.** Every phase or feature that changes setup, commands, the API, the architecture or the
  roadmap updates `README.md` (and `CLAUDE.md` when conventions change) in the same branch.
  - Tick roadmap items and replace "planned" sections with real instructions.
  - Make one focused Edit per section (status, API table, layout, roadmap...), not one big rewrite, so each change can
    be reviewed on its own in the permission prompt.
- **Edit files directly with the Edit/Write tools, never through shell commands** (`sed`, `python` scripts, heredocs,
  `cat >>`). The permission prompt then shows Pablo exactly what is added, removed or renamed. This is mandatory
  for `README.md` and `CLAUDE.md` and applies to every hand-written file. Shell commands may only produce generated files
  (migrations, lockfiles, formatter and linter fixes).
- **Explain all the changes to Pablo.** Pablo wants to understand the reason behind every change, not just see the
  result. How depends on the permission mode Pablo is using:
  - **Normal mode (Pablo approves each edit):** before creating or editing any file, write a short explanation in the
    message right before the tool call, so it sits next to the permission prompt.
    - Format: **`path/to/file`**: what the file is for (one line) → what this change does and why (one or two lines).
    - Batched changes: when several related files are written together (for example a new Django app), give one
      explanation per file in a compact list before the batch, not one long paragraph.
    - Generated or tool-modified files (migrations, lockfiles, formatter fixes) get a one-line note saying which
      command produced them and why.
  - **Auto mode:** no per-file notes. When a subtask/step of the running plan is finished, send **one complete
    explanation** of that step: what was done (files and changes), why it was needed, and any decisions or
    trade-offs. In big phases Pablo then reads one wholesome summary per step instead of scrolling for many small texts.
  - Detecting the mode: Claude Code notifies Claude when Auto mode is turned on or off. When unsure, use normal mode.
  - In both modes keep it concrete. Explain the *why* (design reason, trade-off, which rule or phase it serves), not
    just the obvious *what*.

> [!WARNING]
> 🟠 **PROJECT-SPECIFIC: rewrite for every new project.** Everything from here to the end of the file describes
> this project only (its goal, roles, workflow, architecture and commands).

## Project

**TODO + Weather Planner**: a multi-user web app with a prioritised TODO list next to a weather forecast
(location search with autocomplete; filters for Today / 3 days / 1 week), so users can plan outdoor chores.
See `README.md` for features, the API and the roadmap.

**Current state:** feature-complete at **v1.0.0** (Phases 1–6 done). The backend has JWT auth (`accounts`), tasks
CRUD (`tasks`) and the cached Open-Meteo proxy (`weather`); the frontend has auth, the TODO UI with the details
modal, the weather panel with its 24-hour day card, and rain warnings. Deployment is **local only**: anyone clones
the repo and runs the Docker Compose stack (dev or production). No further phases are planned; new work is
feature/fix branches and `vX.Y.Z` releases.
Keep the *Commands* section accurate. Do not document commands that don't work yet.

## Role

- **Pablo:** lead engineer and architect. Makes the design and stack decisions.
- **Claude:** **senior full-stack developer**. HTML/CSS/JavaScript/React on the frontend; Python/Django/DRF, Go,
  REST APIs, PostgreSQL/SQL, NoSQL (Redis), Docker, Postman and GitHub on the backend.

## Git workflow

Work like a senior developer on a team. The branch model is documented in `README.md` → *Branching strategy*.

**Long-lived branches**
- `main`: production-ready code only. Every merge into it is a release and gets a tag (`vX.Y.Z`). Deployments come from here.
- `develop`: integration branch. Every feature/fix branch starts from it and goes back into it.
- `qa`: testing/staging. `develop` is promoted here for QA. A green `qa` is merged into `main`.

**Short-lived branches** (start from `develop` unless noted; kebab-case; one purpose per branch)
- `feature/<short-name>`: new functionality, e.g. `feature/tasks-crud`
- `fix/<short-name>`: non-urgent bug fixes
- `refactor/`, `test/`, `docs/`, `chore/`, `ci/`: changes that are not features
- `hotfix/<short-name>`: urgent production fix. Starts from `main` and is merged back into both `main` and `develop`.

**Flow:** `feature/*` → `develop` → `qa` → `main` (tag).

**Rules for Claude**
- Run `git pull` on the base branch before creating a branch and before merging. Rebase or merge `develop` into long-running
  feature branches regularly.
- Commit often, one logical part per commit (see *Working agreement → One commit per logical part*). Use Conventional Commits with a scope where useful
  (`feat(tasks): add priority filter`, `fix(weather): handle empty geocoding result`, `test:`, `refactor:`, `docs:`, `chore:`, `ci:`).
  The subject is imperative and ≤ 72 chars, and the body explains *why* when that isn't obvious. Never commit failing tests or secrets.
- Committing on a short-lived branch needs no approval. Pushes and merges do (see *Working agreement*).
- `main`, `qa` and `develop` are **protected by a GitHub ruleset** (`Protect_Long_Live_Branches`): every change needs a PR,
  force-pushes and branch deletion are blocked, and 0 approvals are required. A direct `git push` to them **will be rejected**,
  so always work on a short-lived branch and open a PR (`gh pr create --base develop`) with a summary and test evidence.
- Merge methods: **squash** for short-lived branches into `develop` (one clean commit per feature). **Merge commit** (`gh pr merge --merge`)
  for promotions `develop → qa → main` and hotfix back-merges, so the long-lived branches share history and don't diverge.
- Merged short-lived branches stay on GitHub. Deleting them is an approval item (see *Working agreement*).

## Agreed architecture

```
React SPA (Vite, JavaScript) ──► Nginx (prod) ──► Django + DRF (gunicorn)
                                                   ├── PostgreSQL 16  (users, tasks)
                                                   ├── Redis 7        (weather cache, throttling)
                                                   └── Open-Meteo     (geocoding + forecast, no API key)
```

- **Infra**: `docker-compose.yml` (dev, hot reload) and `docker-compose.prod.yml` (gunicorn + Nginx serving the built SPA);
  GitHub Actions CI runs lint and tests for both sides. Config comes from `.env` (template in `.env.example`).

### How the pieces fit
- **Same-origin API.** The SPA calls relative `/api/v1/...` (`frontend/src/api/client.js`). Vite proxies `/api` to Django in dev
  (`VITE_API_PROXY_TARGET`, `http://backend:8000` in Compose); Nginx will do the same in prod. So CORS is only a fallback.
- **Settings** live in `backend/config/settings/{base,dev,test,prod}.py`. Everything that changes per environment comes from env vars
  (django-environ). `base.py` *requires* `DJANGO_SECRET_KEY`, `DATABASE_URL` and `REDIS_URL`. `test.py` sets defaults for them
  (SQLite in memory, local-memory cache) so `pytest` runs with no services; CI sets `DATABASE_URL` to PostgreSQL.
  `manage.py` defaults to `dev`, `wsgi`/`asgi` to `prod`.
- **Production stack** (`docker-compose.prod.yml`, project `todo-weather-prod`): `web` (`frontend` image, `prod`
  target: Vite build served by `nginx:1.30-alpine`, config in `frontend/nginx/`) is the only published port and
  proxies `/api`, `/admin` and `/static` to `backend` (gunicorn, migrates on start). WhiteNoise serves Django's
  static files and is enabled **only in `prod.py`**: in base it warns about the missing `staticfiles/` and, with
  `filterwarnings = error`, fails every test. `prod.py` defaults are strict HTTPS; plain-HTTP deployments set
  `DJANGO_SECURE_SSL_REDIRECT=false`, `DJANGO_SECURE_HSTS_SECONDS=0`, `DJANGO_SECURE_COOKIES=false`. Keep
  `localhost` in `DJANGO_ALLOWED_HOSTS`: the backend health check uses it. Nginx adds security headers only to
  what it serves itself (Django sets its own), via `snippets/security-headers.conf` included per location.
- **End-to-end smoke tests** (`frontend/e2e/*.e2e.js`, Playwright, `frontend/playwright.config.js`): a real browser
  against the prod stack (`BASE_URL`, default `http://localhost:8080`); Vitest excludes `e2e/`. CI's `smoke` job
  runs them **only on PRs into `qa`/`main`** (that is `qa`'s purpose), with throwaway secrets. Task checkboxes follow
  the server, so use `click()` + `expect(...).toBeChecked()`, not `check()`; scope new-task fields to
  `getByRole('form', { name: 'New task' })` (the list has its own "Filter by priority" select).
- **`AUTH_USER_MODEL = "accounts.User"`**: email is the login (no username).
  `UserManager.normalize_email` lowercases the whole email and `get_by_natural_key` uses `iexact`.
- **Auth:** JWT is the only authentication class. Throttling is opt-in per view through `throttle_scope`
  (`auth` = register + login, 10/min; `weather` = both weather views, 60/min per user). Throttle counters live in the cache.
- **Task priority** is a `PositiveSmallIntegerField` with `Priority` IntegerChoices (1–4), so ordering is numeric.
  The API exposes names (`LOW`…`URGENT`, case-insensitive on input) through `tasks.serializers.PriorityField` and
  `tasks.filters.TaskFilter`.
- **Owner scoping:** owned resources filter `get_queryset()` by `request.user` and set the owner in `perform_create`.
- **Weather** has three layers and no models. `weather/client.py` does the HTTP calls and turns every upstream failure into
  `WeatherServiceUnavailable` (503). `weather/services.py` normalises Open-Meteo's parallel arrays into daily/hourly rows
  (WMO codes → description + icon via `weather/codes.py`) and caches them. `weather/views.py` only validates query
  params. The forecast cache key uses coordinates rounded to 2 decimals; one 7-day entry serves `days=1|3|7`.
  Settings live in `settings.WEATHER`.
- **Backend tests:** shared fixtures in `backend/conftest.py` (`api_client`, `user`, `auth_client`; the cache is cleared
  around every test). Factories live in each app's `tests/factories.py`. `filterwarnings = ["error"]`: any warning fails
  the run. `core/tests/test_health.py` regenerates the OpenAPI schema with `--fail-on-warn`. Weather tests use the
  `mock_open_meteo` fixture (`weather/tests/conftest.py`) and payloads in `weather/tests/payloads.py`.
- **Frontend auth:** `src/auth/tokenStore.js` keeps the access token in memory and the refresh token in
  `localStorage` (key `todo-weather.refresh`). The interceptors in `src/api/client.js` add `Bearer`, and on a 401
  refresh **once** (a single shared `refreshPromise`) and retry. A failed refresh clears the tokens and fires
  `onSessionExpired`. `AuthProvider` restores the session on load (`status: loading → authenticated | anonymous`),
  and logout/expiry clears the TanStack Query cache. `RequireAuth` / `GuestOnly` in `src/auth/RouteGuards.jsx` guard
  routes. `displayName(user)` = first name or email local part.
- **Frontend tasks** (`src/features/tasks/`): `TasksPanel` renders two cards, `TaskForm` ("New task") and the list
  card ("Your tasks"), with `TaskFilters` in a toolbar. `TaskItem` is a 3-column grid (checkbox | title + tags |
  icon actions). Only the middle wraps, so the actions stay aligned in every row. The middle is `.text` (title +
  tags) plus, when an outdoor task has a rain warning, `.tagStack`: Outdoor above the warning, centred on `.text`
  (Pablo's choice); at ≤ 600px it moves under `.text`, because beside it the title gets squeezed to ~0px. The modes are view, edit and
  confirm-delete. Completed tasks have edit disabled; delete always works. Hooks in `useTasks.js` invalidate
  `['tasks']` after writes, and the list keeps the server's order. Inputs, selects and buttons share one height
  (`index.css`, which also holds the shared `.segmented` toggle style).
  The title is a button opening `TaskDetails` (read-only modal on an HTML `<dialog>`; full-screen ≤ 600px). The row and
  the modal share `TaskTags.jsx` (`PriorityBadge`, `OutdoorBadge`, `RainTag`) and `dates.js`, so they always match:
  don't restyle a tag in one place only. jsdom has no `showModal()`/`close()`: the modal falls back to the `open`
  attribute, `autoFocus` puts focus on × in both, and Esc is handled explicitly.
- **Frontend weather** (`src/features/weather/`): the selection (location, range in days, open day) lives in the
  dashboard via `useWeatherSelection`, because two cards share it: `WeatherPanel` (combobox `LocationSearch`,
  `ForecastFilters`, `ForecastList` whose day rows are `aria-pressed` toggles) and `DayDetail`, the full-width
  24-hour card (last grid item, `grid-column: 1 / -1`). Both call `useForecast(location)`, i.e. the same cached query.
  The hours are one horizontal scroller: `--visible` whole tiles (12, 8 at ≤ 900px, 4 at ≤ 600px) with snapping;
  ‹ › come from `src/hooks/useHorizontalPager.js` (hidden on phones). Jumps made from code may fire no scroll
  event, so call the hook's `refresh()` after them. Today starts at the tile of `current.time` (already the
  place's local time), labelled "Now"; other days at 00:00. When checking this in the browser pane, the pane
  must be visible: a hidden page pauses animation frames and scroll events. The picked place is saved per user in `localStorage`
  (`savedLocation.js`, key `todo-weather.location.<userId>`; storage errors mean "nothing saved"). Display helpers
  are in `format.js`: dates are calendar dates formatted in UTC, so the viewer's timezone can't shift them.
  `weatherEmoji(icon, isDay)`: hourly tiles pass the backend's per-hour `is_day` (real sunset/sunrise); at night
  no sun shows (clear → 🌙, partly cloudy → ☁️, drizzle/showers → 🌧️). A missing flag (older cache) counts as day.
  Daily rows always use day icons.
- **Frontend rain warnings** (Pablo's rules, in `src/features/weather/rain.js`): `rainLevel(probability)` is
  `'possible'` from 30%, `'likely'` from 60%. `TasksPanel` gets the weather panel's `location` and uses
  `useTaskWeather(location)` (all 7 forecast days, same forecast query): `forTask(task)` gives `rain` to tag **open
  outdoor tasks with a due date** and `weather` (place + day) for the details modal; each tag shows the level
  word, not just a colour. `WeatherPanel` uses
  `useOpenOutdoorTasksByDate` (`['tasks', open filters]` key, so task writes refresh it) to add "N outdoor tasks
  due" to rainy day rows. No place picked = no warnings; there are no per-task locations.
- **Frontend tests** run the whole app (`renderApp({ route })` in `src/test/utils.jsx`) against
  `src/test/fakeApi.js`, an in-memory MSW fake that mirrors the backend contract: rotation, blacklist, ownership 404s,
  filters, ordering, read-only completed tasks and the weather proxy. Helpers: `signIn`, `seedUser`, `seedTask`,
  `expireAccessTokens`, `expireSession`, `failWeather` / `restoreWeather` (503), `LOCATIONS`, `fakeApi.calls`.
  `src/test/setup.js` resets the fake API, the tokens and `localStorage` after every test, and lets async queries
  wait up to 3 s (debounce + request on slow CI). Unhandled requests fail the test. Query `option`s inside the
  `Locations` listbox: the priority `<select>`s have options too.
- **Accessibility checks (axe 4.14):** `src/a11y.test.jsx` scans every screen with `expectNoA11yViolations()`
  (`src/test/axe.js`; contrast off, jsdom has no colours; oxlint knows it as an assertion). `e2e/a11y.e2e.js` scans
  in a real browser in light and dark mode, contrast included. New screens or states get a scan in both. E2E test
  passwords must not resemble the email: Django's validator rejects them.

### Key design rules
- **The frontend never calls Open-Meteo directly.** The `weather` app proxies it, normalises the response and caches it
  in Redis (15 min per rounded lat/lon; searches 24 h). Only `weather/client.py` may make HTTP calls to Open-Meteo.
  Never cache failures. Never hit the real API in tests: use the `mock_open_meteo` fixture, which turns any unmocked
  request into an error.
- **"Real-time" weather** means a debounced (~300 ms) location autocomplete. Picking a location fetches a 7-day
  forecast **once**. The Today / 3-day / 1-week filters slice that data on the client, with no extra request, and
  the 24-hour day card takes its hours from the same data.
- **Per-user isolation:** every task queryset is filtered by `owner=request.user`. Tests must check that one user
  can't read or change another user's tasks (expect 404, not 403). Owner-scoped views must return
  `Model.objects.none()` when `swagger_fake_view` is set, or OpenAPI generation fails.
- **User model:** always reference it through `get_user_model()` / `settings.AUTH_USER_MODEL`. Keep both
  `UserManager.normalize_email` (full lowercase) and the `iexact` `get_by_natural_key`, or duplicate accounts that
  differ only by letter case become possible.
- **Priority** is numeric in the database. Never sort or compare priorities as strings.
- **Completed tasks are read-only until reopened.** `TaskSerializer.validate` returns 400 for any change to a
  completed task unless the request sets `is_completed: false`; deleting is always allowed. The UI reflects this
  (edit disabled) but never replaces the API rule.
- **Token storage** (Pablo's decision): access token in memory only, refresh token in `localStorage`. Don't move tokens
  (e.g. to `httpOnly` cookies, a possible future hardening) without Pablo's approval.
- **No native browser dialogs** (`window.confirm`, `alert`, `prompt`): browsers can block or auto-dismiss them, which
  broke deleting once. Use in-app UI (e.g. the inline delete confirmation, or a `<dialog>` element like the details
  modal).
- **Text on the accent colour uses `--on-accent`**, never `#fff`: the dark-mode accent is light, and white on it failed
  WCAG AA (2.54:1).
- **Pending major updates** (left for Pablo's review): gunicorn 27, `@testing-library/jest-dom` 8, `msw` 3.
- **`src/test/fakeApi.js` mirrors the backend contract.** Any backend change to endpoints, validation or ordering
  updates the fake in the same branch, or the frontend tests drift from reality. The same goes for the Postman
  collection (`docs/postman/`): new or changed endpoints update it too, and it must still pass with Newman.
- **API schema:** every new view gets `extend_schema` where the schema can't be inferred. `check --deploy` must stay
  warning-free (drf-spectacular warnings count).
- API is versioned under `/api/v1/`. DRF throttling applies to the auth and weather endpoints.

## Delivery phases

The phase list and its status live in `README.md` → *Roadmap*. All phases are done; there is no Phase 7 (Pablo
decided to stay with local Docker Compose deployment). New work runs on its own `feature/*`/`fix/*` branch from
`develop`, updates the README, and ships in a release (`develop → qa → main`, tag `vX.Y.Z`).

## Commands

```bash
docker compose up --build                 # full stack: frontend :5173, API :8000, Postgres :5433, Redis :6379
docker compose exec backend python manage.py <cmd>   # migrate, createsuperuser, makemigrations...
docker compose up -d --build -V frontend  # after frontend dependency changes (-V renews the node_modules volume)
docker compose exec db psql -U todo -d todo_weather -c "SELECT * FROM tasks_task;"   # check data in PostgreSQL

# Production stack (Nginx :8080 → gunicorn); needs .env.prod (template: .env.prod.example)
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build --wait
docker compose -f docker-compose.prod.yml --env-file .env.prod down

# Postman collection against the prod stack (throwaway account; Newman via npx, not a project dependency)
npx newman run docs/postman/todo-weather.postman_collection.json -e docs/postman/prod-stack.postman_environment.json --env-var email=newman@example.test --env-var password=Some-Pa55word
```

Backend (run from `backend/`, venv at `backend/.venv`, Python 3.12):
```bash
.venv/bin/pytest                                   # all tests + coverage gate (90%)
.venv/bin/pytest core/tests/test_health.py -k database --no-cov   # single test
.venv/bin/ruff check . && .venv/bin/ruff format --check .
DJANGO_SETTINGS_MODULE=config.settings.test .venv/bin/python manage.py makemigrations --check --dry-run
docker compose exec -e DATABASE_URL=postgres://todo:todo-dev-password@db:5432/todo_weather backend pytest  # on Postgres
```

Frontend (run from `frontend/`). The lockfile is written by **npm 11**. The local npm 10.9 crashes (`edgesOut` bug),
so use `npx -y npm@11 install <pkg>` when changing dependencies:
```bash
npm test                                           # Vitest once; npm run test:watch for watch mode
npx vitest run src/features/tasks/TasksPanel.test.jsx  # single file
npm run coverage                                   # thresholds 90%
npm run lint && npm run format:check && npm run build
npm run test:e2e                                   # Playwright smoke tests; needs the prod stack on :8080
```

Before committing: `backend/.venv/bin/pre-commit run --all-files`. CI (`.github/workflows/ci.yml`) runs the same checks plus
`check --deploy` on prod settings and the Docker image builds.
