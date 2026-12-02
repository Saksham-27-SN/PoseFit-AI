# PoseFit AI

**Train smarter. Move better.**

PoseFit AI is a B.Tech computer science project and local-first virtual fitness trainer. It uses a webcam to guide 12 exercises, estimates joint angles, counts valid movement cycles or timed holds, and offers optional spoken coaching. Signed-in users can build workout plans, track food and hydration, and review saved training sessions.

## Problem and research objectives

Manual repetition counting gives little feedback about movement range. PoseFit investigates whether a pretrained single-camera pose estimator and a transparent finite-state machine can identify complete exercise cycles under common home-workout conditions. The project separates pose estimation, timing, heuristic feedback, persistence, and evaluation so each stage can be inspected independently.

Manual exercise selection is the primary workflow. Experimental automatic selection recognizes squats and dumbbell curls using visible knee and elbow angles. It waits for sufficient evidence and locks the choice for the session. No exercise classifier was trained for this project.

## Features

- Overview with today’s workout and nutrition, weekly training-day goal, achievements, and recent sessions.
- Optional adult Fitness Assessment with live BMI screening and estimated energy needs.
- Personalized weekly Workout Planner with equipment, schedule, experience, injury review and recovery settings.
- AI Workout with camera overlays, exercise-specific cues, rep or hold tracking, set and rest timers, spoken feedback, and workout saving.
- Exercise Library with anatomy demos, plus filterable Workout History and Progress Analytics.
- Nutrition & Diet with ingredient-aware meal plans, meal replacement, food logs, and hydration tracking.
- Account profile, per-user preferences, and responsive dark and light themes.

## Project layout

| Path | Contents |
| --- | --- |
| `frontend/src/` | React pages, planning and nutrition logic, voice coach, and pose engine |
| `frontend/public/` | Exercise frames and nutrition ingredient images |
| `frontend/scripts/` | Model download and MediaPipe WASM setup |
| `frontend/e2e/` | Playwright browser tests |
| `backend/posefit/` | FastAPI routes, authentication, analytics, and SQLAlchemy models |
| `backend/migrations/` | Alembic schema history, including nutrition and voice coaching |
| `backend/tests/` | API, analytics, and evaluation tests |
| `evaluation/`, `docs/` | Synthetic fixtures, evaluation tools, and verification guides |

## Technology

React, TypeScript, Vite, Tailwind CSS, Lucide, React Router, and Recharts power the frontend. MediaPipe Tasks Vision runs video inference locally. FastAPI, SQLAlchemy, Pydantic, Alembic, and SQLite power the API. MySQL is optional. The offline evaluation path uses MediaPipe Tasks for Python, OpenCV, and NumPy.

## Run locally

Install **Node.js 22.12 or newer**, **Python 3.12**, and [uv](https://docs.astral.sh/uv/getting-started/installation/). Use two terminals from the repository root.

```sh
git clone https://github.com/Saksham-27-SN/PoseFit-AI.git
cd PoseFit-AI
```

**Terminal 1, backend (PowerShell or Bash)**

```sh
cd backend
uv sync --locked
uv run --locked alembic upgrade head
uv run --locked uvicorn posefit.main:app --host 127.0.0.1 --port 8000
```

**Terminal 2, frontend (PowerShell or Bash)**

```sh
cd frontend
npm ci
npm run model
npm run dev
```

Open **http://localhost:5173**. Swagger UI is at **http://localhost:8000/api/docs** and health at **http://localhost:8000/api/health**. Vite proxies `/api` to port 8000. The npm postinstall copies MediaPipe WASM from the locked package. `npm run model` downloads Google's versioned Pose Landmarker Lite bundle into `frontend/public/models/`. If no local bundle is present, the browser attempts to load the same version from Google Cloud Storage. On a restricted network, allow that host or transfer the official bundle into that directory through your approved process. The app never sends webcam images to that host.

On Windows PowerShell, use the same commands from VS Code's integrated terminals. For optional environment overrides, run `Copy-Item .env.example .env` at the repository root. The Bash equivalent is `cp .env.example .env`.

The browser treats localhost as a secure context. Click **AI Workout → Start camera**, then grant browser permission. Select a device when more than one is available. A remote deployment requires HTTPS plus any browser or embed permissions for the camera. If a different app is using the camera, close it before retrying.

Register from the home page, then complete Fitness Assessment or skip it and return later. Save workout preferences in Workout Planner, start a planned session from Overview, and save the result to see it in Workout History and Progress Analytics. Open Nutrition & Diet to set dietary preferences and track intake by date. The first migration creates an empty SQLite database automatically, so no existing database or demo account is needed.

Enable voice coaching under **Settings → AI trainer preferences**, then use **Test Voice**. Speech relies on the browser and operating system’s speech synthesis. Hindi and Hinglish use an available Hindi voice and fall back to English. Voice availability and audible output vary by device.

### Troubleshooting

- **API unavailable** — Run the backend from `backend/`, apply migrations, and check `/api/health`.
- **Port in use** — Stop the conflicting local service or configure the Vite proxy and allowed origins to match the ports you choose.
- **Pose model unavailable** — Run `npm run model` from `frontend/` and reload. Run `npm ci` to restore the WASM assets if dependencies were incompletely installed.
- **No camera or voice** — Check camera permissions, available cameras and system speech voices. Use a supported browser on localhost or HTTPS.

### Configuration

| Variable | Use |
| --- | --- |
| `POSEFIT_DATABASE_URL` | SQLAlchemy URL. Default `sqlite:///./posefit.sqlite3`, relative to the backend working directory. |
| `POSEFIT_ORIGINS` | Comma-separated browser origins allowed for cross-origin API requests. Local defaults cover localhost and 127.0.0.1 on port 5173. |
| `POSEFIT_SECURE_COOKIE` | Set to `true` in HTTPS deployments. |
| `POSEFIT_SESSION_HOURS` | Login lifetime. Defaults to 168 hours. |
| `POSEFIT_API_TARGET` | Vite-only override for the development or preview API proxy. Defaults to `http://127.0.0.1:8000`. |

For MySQL, create an empty `utf8mb4` database and a database-scoped user. In `.env`, set `POSEFIT_DATABASE_URL=mysql+pymysql://USER:PASSWORD@HOST:3306/posefit?charset=utf8mb4` with URL-encoded credentials as needed. Run `uv sync --locked --extra mysql`, then `uv run --locked alembic upgrade head`. Live MySQL behavior requires a running MySQL instance.

For deployment, build with `npm run build`, serve `frontend/dist` with SPA fallback, and proxy `/api` on the same HTTPS origin to Uvicorn. Preserve the external host and trusted HTTPS scheme. Keep the database outside static file paths and back it up. The development authentication limiter is per process and IP. For multiple workers or a shared proxy, enforce an appropriate shared rate limit at ingress and trust forwarded client information only from that proxy.

## Architecture

```mermaid
flowchart LR
    Camera[Webcam] --> Video[Browser video]
    Video --> Model[MediaPipe Pose Landmarker]
    Model --> Engine[Visibility and exercise engine]
    Engine --> Overlay[Overlay and feedback]
    Engine --> Session[Session summary]
    Session -->|User saves| API[FastAPI]
    API --> Database[(SQLite or MySQL)]
    Database --> API
    API --> UI[Dashboard, history and analytics]
```

### Methodology

```mermaid
flowchart TD
    Frame[Next video frame] --> Detect[Detect up to 33 landmarks]
    Detect --> Confident{Required landmarks in bounds and visible?}
    Confident -->|No| Reset[Reset the in-flight cycle and prompt the user]
    Confident -->|Yes| Angles[Calculate and smooth angles]
    Angles --> FSM[Apply movement-state thresholds]
    FSM --> Feedback[Display angle, movement stage and rule feedback]
    FSM --> Count[Count only a complete valid cycle]
```

For an angle at B, compute vectors BA and BC and apply `acos(clamp(dot(BA, BC) / (|BA| |BC|), -1, 1))`, then convert to degrees. The inputs use normalized image coordinates, so x differences are multiplied by video width divided by height. Zero-length vectors produce no angle. Exponential smoothing reduces jitter before the finite-state machine sees the measurement. The knee angle uses hip, knee and ankle. The elbow angle uses shoulder, elbow and wrist. Visibility, dwell time, range, minimum movement duration, and a maximum cycle duration gate counting. The thresholds are engineering defaults defined in [rules.json](frontend/src/vision/rules.json).

```mermaid
stateDiagram-v2
    [*] --> AwaitExtension
    AwaitExtension --> Ready: Stable extension
    Ready --> Flexing: Leave extension threshold
    Flexing --> Bottom: Reach contraction threshold
    Bottom --> Returning: Rise above rebound threshold
    Returning --> Completed: Return to full extension with valid range and duration
    Flexing --> Completed: Return early and record a partial attempt
    Completed --> Ready: Stable extension
    Flexing --> AwaitExtension: Tracking lost or timed out
    Bottom --> AwaitExtension: Tracking lost or timed out
    Returning --> AwaitExtension: Tracking lost or timed out
```

For squats, use a side view. For curls, use the side where the working shoulder, elbow, and wrist are visible. In both-arm mode, the session counts one rep per matched left-right pair within the same set, even if the arms alternate. Individual arm counts are reported separately. Measured posture cues cover observable torso lean and upper-arm drift. The browser cannot infer dumbbell weight, muscle activation, or reliable 3D posture from these measurements.

### Data model

```mermaid
erDiagram
    USERS ||--|| SETTINGS : configures
    USERS ||--o{ AUTH_SESSIONS : authenticates
    USERS ||--o{ WORKOUTS : owns
    WORKOUTS ||--o{ WORKOUT_SETS : contains
    WORKOUTS ||--o{ FEEDBACK_EVENTS : records
```

Users store a unique email and an Argon2 password hash. Auth sessions store only the hash of a random token plus its expiry. Workout sessions store a user-scoped UUID for idempotency, exercise, timestamps, active seconds, repetition totals, set outcomes, and optional angle and arm summaries. Sets and events are dependent rows. User and workout deletion cascade through the dependent data. Analytics use persisted workout rows. Dashboard totals are all-time, trend ranges are UTC, the week starts Monday, and the streak includes a run through today or yesterday.

### Workout sequence

```mermaid
sequenceDiagram
    participant U as User
    participant B as Browser trainer
    participant A as FastAPI
    participant D as Database
    U->>B: Grant camera access and start session
    B->>B: Infer landmarks, count reps, and time active sets
    U->>B: End and select Save workout
    B->>A: POST /api/workouts with session UUID
    A->>D: Insert or return existing owned session
    A-->>B: Saved session
    U->>B: Open History or Analytics
    B->>A: Request owned records
    A->>D: Read saved workouts
    A-->>B: Sessions or aggregate metrics
```

### REST endpoints

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/api/health` | Check connectivity and migrated user table |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Account and session lifecycle |
| GET, PUT, DELETE | `/api/me` | Read, update or delete the authenticated account |
| PUT | `/api/me/password` | Change password and rotate sessions |
| GET, PUT | `/api/settings` | Read or update preferences |
| PUT | `/api/fitness-assessment` | Save or skip the account’s assessment |
| GET, PUT | `/api/workout-check-in` | Read or set today’s recovery choice |
| GET, PUT | `/api/nutrition/preferences`, `/api/nutrition/days/{day}` | Read or save account-scoped diet settings and daily logs |
| GET, POST | `/api/workouts` | Filtered paginated history or idempotent save |
| GET, DELETE | `/api/workouts/{workout_id}` | Read or remove an owned session |
| GET | `/api/dashboard`, `/api/analytics` | Workout totals, activity buckets, distribution, streak, and records |

The OpenAPI document is served under `/api/openapi.json`. Sessions use an HttpOnly SameSite cookie. The backend validates origins and workout payloads, and scopes history and metrics to the signed-in user.

## Testing

From `backend/`

```sh
uv run --locked ruff check . ../evaluation
uv run --locked alembic check
uv run --locked pytest
uv run --locked pip-audit
```

From `frontend/`

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm audit
npx playwright install chromium
npm run test:e2e
```

The Playwright configuration starts its own API and Vite processes on ports 8008 and 4173 and uses a temporary SQLite database. It checks both model-error handling and real MediaPipe initialization when the local model file is installed. The repetition-driven browser flow uses deterministic test-only landmarks. Vitest and Pytest also consume shared synthetic angle fixtures. See the [verification report](docs/verification.md) and [manual webcam checklist](docs/webcam-checklist.md).

## Evaluation and privacy

The [evaluation guide](evaluation/README.md) describes consent, annotation, held-out evaluation, and metric definitions. No participant dataset or field accuracy claim ships with this project. Live frames are processed on the device. Only authenticated users who choose to save a workout send summary data. Users can disable persistence of movement events, delete individual sessions, or delete their account.

PoseFit AI is a fitness assistance prototype. Camera estimates depend on angle, lighting, visibility, and movement speed. BMI is a screening measure. Energy, macro, hydration, and exercise expenditure figures are estimates. Injury and allergy filters support review and planning. Discuss medical restrictions with a qualified professional. Future work includes consented multi-condition evaluation, improved tracking robustness, accessibility testing across browser and device combinations, and deployment-scale analytics.

## Third-party sources and credits

- Exercise imagery is attributed on the app’s **Exercise artwork credits** page. CrossFitOS imagery uses [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The project displays the frames at different sizes, pairs them for comparison, and sequences them in demos. The source uses Z-Anatomy (CC BY-SA 4.0), based on BodyParts3D (CC BY 4.0), and MakeHuman (CC0).
- Pose inference uses [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker). The official versioned Lite model is downloaded during setup.
- Ingredient values are estimates based on [USDA FoodData Central](https://fdc.nal.usda.gov/). Ingredient images are generated illustrations of the listed foods. Exercise-energy estimates use the [Adult Compendium](https://pacompendium.com/adult-compendium/).

## Screenshots

Captured from the running application with a synthetic demo account and temporary workout records.

![Overview with weekly activity and daily fitness cards](docs/screenshots/overview.jpg)

| Workout Planner | Nutrition & Diet |
| --- | --- |
| ![Personalized weekly workout schedule](docs/screenshots/workout-planner.jpg) | ![Nutrition and hydration dashboard with meal planning](docs/screenshots/nutrition.jpg) |

[View the Exercise Library screenshot](docs/screenshots/exercise-library.jpg).
