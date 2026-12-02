# PoseFit AI verification report

The audit ran against the PoseFit AI source, a fresh migrated SQLite database, and Chromium. Development and production-build smoke checks used separate databases. The application starts with an empty history. The visual audit inserted one explicitly synthetic test workout into its isolated database through the REST API.

## Feature verification

| Area | What was checked |
| --- | --- |
| Landing and exercise library | Landing calls to action, FAQ, privacy link, mobile drawer, both exercise guides, and exercise-specific trainer launch. |
| Accounts | Registration, duplicate email, password visibility, invalid and valid credentials, protected redirects, logout, profile edits, password rotation, account deletion, authentication rate limiting, and rejection of cross-site requests. |
| Preferences | Training target, preferred exercise, theme, and persistence across reload. Camera controls and movement-event privacy were exercised separately. |
| Pose pipeline | Real MediaPipe loaded the local model and processed Chromium's virtual camera. A static illustration streamed through the browser produced visible landmarks and non-empty canvas output. Tests checked fullscreen and mirror alignment, camera permission errors, model download failure, and track cleanup on stop and route changes. |
| Exercise engine | Known-angle geometry and aspect correction, confidence validation, smoothing, complete and partial cycles, fast-cycle rejection, duplicate prevention, tracking-loss recovery, independent arms, both-arm pairing, posture-event debouncing, and experimental recognition with an unknown state. Tests used deterministic landmark sequences and shared synthetic angle fixtures. |
| Workout state | Start, confirmation-based reset, ignored inactive reps, pause and resume, active-time freeze, rest, skip rest, target completion, manual end, summary, save, and duplicate-save prevention. |
| Storage and history | SQLite migrations, referential cleanup, records after page reload, ownership isolation, exercise and date filters, search, sorting, pagination, CSV download, details, and deletion. |
| Dashboard and analytics | Empty and one-session states, persisted session totals, exercise distribution, trends, daily/weekly/monthly buckets, streak, weekly goal, personal records, range filtering, and analytics updating after deletion. |
| UI and responsiveness | Inspected landing, login, register, both library detail pages, library, trainer, summary, dashboard, history, session details, analytics, profile, and settings at desktop and mobile sizes. Production-build overflow checks covered 320, 390, 768, and 1440 px. |
| Offline evaluation | Shared cycle fixtures and one-to-one event matching passed. OpenCV decoded a 30-frame clip built from a generated still image, MediaPipe produced landmark results, and the script wrote landmark output and metrics. This checked the processing path with synthetic input. |

## Test results

| Check | Result |
| --- | --- |
| Locked npm install, ESLint, TypeScript, Vite production build | Passed |
| Vitest | 26 passed |
| Ruff | Passed |
| Pytest | 23 passed |
| Playwright Chromium | 7 passed |
| Alembic SQLite upgrade, downgrade to base, re-upgrade, and schema check | Passed |
| MySQL Alembic SQL generation | Passed |
| npm audit and pip-audit, including the installed Python optional dependencies | Reported zero known vulnerabilities |
| Built site and live API | Served successfully and passed production-build browser smoke checks |

The browser runs surfaced a password accessible-name issue, a logout/protected-route race, and mobile history overflow. The audit fixed those defects and tightened validation so error responses do not echo submitted passwords. Dependency upgrades addressed advisories reported by the initial scans. Ruff and Pytest passed after the backend fixes. The Pytest run emitted a dependency deprecation warning for Starlette's TestClient HTTP client.

## Remaining checks and limitations

- The cloud machine had no physical webcam. Verify camera permission on the target browser, device switching, live skeleton alignment, real movement under different conditions, and spoken feedback using the [manual webcam checklist](webcam-checklist.md).
- Google Cloud Storage returned a proxy denial in this environment. For the inference checks, the installed local test bundle came from the version-pinned npm archive `ptmaker-vision-models@1.0.0`, with model SHA-256 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`. The binary is ignored by Git. The documented install and browser fallback use Google's versioned Pose Landmarker Lite URL.
- The offline Linux smoke check used Debian's `libgles2` runtime, extracted from a package verified against Debian's signed index. Other Linux hosts may need that package before importing the MediaPipe native runtime.
- MySQL configuration and migration SQL were checked without a running MySQL instance. The live persistence tests used SQLite.
- Side-view geometry, visibility, lighting, frame rate, and camera angles influence estimates. Automatic recognition is experimental. No participant data or held-out accuracy results were collected. Browser coverage is Chromium, and performance on other devices remains to be measured.
- The optional Gemini assistant was not implemented. The live trainer runs without AI-service credentials.

## Run locally

Prerequisites are Node.js 22.12 or newer, Python 3.12, and uv. Start these from separate terminals at the project root.

```sh
cd backend
uv sync --locked
uv run --locked alembic upgrade head
uv run --locked uvicorn posefit.main:app --host 127.0.0.1 --port 8000
```

```sh
cd frontend
npm ci
npm run model
npm run dev
```

Visit **http://localhost:5173**. These commands work in PowerShell and Bash. The [README](../README.md) includes optional MySQL configuration, the API reference, and commands to rerun checks.
