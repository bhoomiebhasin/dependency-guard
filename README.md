# DependencyGuard

DependencyGuard is a MERN developer application for managing projects, importing npm dependency manifests, comparing package versions, and reviewing known security advisories from OSV.dev. Project, dependency, vulnerability, analytics, and scan-history data is stored in MongoDB Atlas.

The application is iterative and intentionally does not include repository synchronization, scheduled scans, or automated dependency updates.

## Technology stack

| Area | Technologies |
| --- | --- |
| Frontend | React, Vite, JavaScript, Tailwind CSS v4, React Router DOM, Axios, Lucide React, Recharts, React Hot Toast |
| Backend | Node.js ES modules, Express 5, Mongoose, MongoDB Atlas, bcryptjs, JSON Web Tokens, Multer, semver, express-rate-limit |
| Data sources | npm Registry API, OSV.dev API |

Vite 8 requires Node.js `^20.19.0` or `>=22.12.0`.

## Features

- Registration, login, logout, protected routes, bcrypt password hashing, and HTTP-only JWT cookies.
- Owner-scoped project create, read, update, and delete.
- In-memory `package.json` upload and npm `package-lock.json` v2/v3 upload, including transitive resolved packages.
- npm published/compatible-version analysis using semantic versioning.
- OSV vulnerability scans with exact-version confirmation, potential range matches, affected/fixed versions, and severity details.
- Database-backed scan history, scan comparisons, historical health-score chart, and dashboard analytics.
- Responsive dark-mode interface with loading, empty, partial-scan, and error states.

## Application architecture

```text
client/
  src/components/      Shared UI, project forms, authentication/protected-route guards
  src/context/         Authentication state
  src/layouts/         Sidebar and top-navigation application shell
  src/pages/           Dashboard and routed product pages
  src/services/api.js  Credentialed Axios API client
server/
  config/              MongoDB connection
  controllers/         Validation, CRUD, analysis, and scan-history handlers
  middleware/          JWT authentication and bounded memory uploads
  models/              Mongoose schemas
  routes/              Authenticated API route groups
  services/            npm Registry, OSV, semver, scoring, and history logic
  utils/               Targeted MongoDB index/data migrations
```

During development, Vite proxies `/api` requests to `http://localhost:5000`. The JWT is stored in an HTTP-only cookie, not local storage.

## Database schema

- **User (`users`)**: name, normalized unique email, password hash, timestamps.
- **Project (`projects`)**: name, description, owner reference, optional repository name, timestamps.
- **Dependency (`dependencies`)**: project reference, package name, declared version range, optional exact resolved version and lockfile path, latest/compatible npm versions, version-analysis status, vulnerability-scan state, and production/development type.
- **Vulnerability (`vulnerabilities`)**: project/dependency/scan references, OSV ID and aliases, confirmed/potential finding status, OSV severity and description, affected ranges/versions, fixed versions, and matched/resolved versions. Unique key: project + package + advisory.
- **VulnerabilityScan (`vulnerabilityscans`)**: owner/project scope, checked/failed/insufficient-version counts, finding count, scan status, and date.
- **ScanHistory (`scanhistories`)**: project, scan date/type/status, dependency/outdated/vulnerability counts, version/vulnerability coverage, failed dependency count, and nullable health score.

Users own projects. Dependencies and scan records reference projects; vulnerability records reference a project and dependency. Project deletion removes its project-owned dependencies, findings, and scan records in a transaction.

## Health score

The **DependencyGuard health score is application-defined, not an industry-standard security score**. For complete analysis data, the raw score is:

```text
100 - 25C - 15H - 8M - 3L - 2O
    - 0.5 * (25PC + 15PH + 8PM + 3PL)
```

The result is clamped to `0–100`. `C/H/M/L` are unique confirmed OSV advisories by severity; `PC/PH/PM/PL` are potential declared-range matches by severity; `O` is the outdated dependency-entry count. Potential matches receive half weight because a declared range does not prove the installed version. The score is withheld when version/vulnerability coverage is incomplete or a finding lacks usable severity.

## Installation and running

### Backend

```powershell
cd server
Copy-Item .env.example .env
```

Set the values in `server/.env` locally, then:

```powershell
npm install
npm run dev
```

The API connects to MongoDB before listening on port 5000. Startup applies targeted dependency/vulnerability index migrations.

### Frontend

In another terminal:

```powershell
cd client
npm install
npm run dev
```

Open the Vite URL, normally `http://localhost:5173`. To build the frontend, run `npm run build` from `client`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `PORT` | API port; defaults to `5000`. |
| `MONGODB_URI` | MongoDB Atlas connection URI. |
| `JWT_SECRET` | Random signing secret with at least 32 characters. |
| `CLIENT_ORIGIN` | Allowed credentialed browser origin; defaults to `http://localhost:5173`. |
| `NODE_ENV` | Set to `production` to enable secure cookies. |

`server/.env.example` contains placeholders, not secrets. `.gitignore` excludes `.env` and `.env.*` while allowing `.env.example`.

## API documentation

All paths below are prefixed with `/api`. Routes require the authentication cookie unless marked **public**. Responses use JSON.

### Health and authentication

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Public API liveness. |
| `GET` | `/database/health` | Public database connectivity status only; host/database identifiers are not returned. |
| `POST` | `/auth/register` | Register with `{ "name", "email", "password" }`; sets the HTTP-only session cookie. |
| `POST` | `/auth/login` | Authenticate with `{ "email", "password" }`; sets the session cookie. |
| `GET` | `/auth/profile` | Get the authenticated user's public profile. |
| `POST` | `/auth/logout` | Clear the session cookie. |

Register and login are limited to 10 attempts per 15 minutes per client IP. Passwords are hashed with bcryptjs; JWTs and password values are not returned by the API.

### Projects and dependencies

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/projects` | Create an owned project. |
| `GET` | `/projects?page=1&limit=20` | List owned projects with pagination. |
| `GET` | `/projects/:id` | Get an owned project summary. |
| `PUT` | `/projects/:id` | Update project metadata. |
| `DELETE` | `/projects/:id` | Transactionally delete the project and its related records. |
| `GET` | `/projects/:id/scans` | List scan history for an owned project; supports `scanType`. |
| `POST` | `/dependencies/upload/:projectId` | Import `package.json` from multipart field `file`; replaces manifest-derived dependencies (max 1 MB). |
| `POST` | `/dependencies/upload-lock/:projectId` | Import `package-lock.json` v2/v3 from multipart field `file`; stores resolved/transitive versions (max 5 MB). |
| `GET` | `/dependencies/project/:projectId` | List a project's dependency entries. |
| `GET` | `/dependencies?page=1&limit=50` | List dependencies; supports `projectId`, `search`, `status`, and `dependencyType`. |
| `POST` | `/dependencies/analyze` | Analyze all owned dependencies against npm Registry with semver and write version-analysis history per project. |

### Vulnerabilities, analytics, and scan history

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/vulnerabilities/scan` | Scan owned dependency entries with OSV.dev and persist findings/coverage. |
| `GET` | `/vulnerabilities?page=1&limit=50` | List unique findings; supports `projectId` and `severity`. |
| `GET` | `/analytics/dashboard` | Return owner-scoped counts, distributions, scan coverage, attention projects, and health score. |
| `GET` | `/scans?page=1&limit=50` | List owner-scoped history; supports `projectId` and `scanType`. Project-filtered results include latest-vs-previous comparison deltas. |

## Screenshots

No screenshots are included yet. Suggested locations for future captures:

- `docs/screenshots/dashboard.png`
- `docs/screenshots/projects.png`
- `docs/screenshots/vulnerabilities.png`
- `docs/screenshots/scan-history.png`

## Validation performed

- Complete browser journey with synthetic data: register, create project, upload `package.json`, extract dependencies, analyze versions, scan OSV, view dashboard, and compare project scan history.
- Separate UI registration/login check.
- API smoke checks for npm lockfile versions 2 and 3, including a transitive dependency; both imports reported expected production/development counts and resolved versions.
- `npm audit --audit-level=moderate` reported zero vulnerabilities for both workspaces.
- Backend syntax checks and frontend production build passed.
- Temporary test accounts and generated database records were removed after testing.

## Remaining limitations

- `package.json`-only vulnerability findings are potential range overlaps; exact confirmation requires a resolved version from `package-lock.json`.
- Only npm lockfile v2/v3 is parsed. Yarn/pnpm lockfiles are not supported.
- Registry and OSV scans are user-triggered; there is no scheduled/background scanner or repository synchronization.
- OSV may omit severity or provide only a raw CVSS vector; the app marks severity unavailable and may withhold the health score.
- Findings reflect OSV.dev coverage at scan time and do not guarantee a project is secure.
- The score is a transparent application-defined indicator, not a recognized industry metric.
- Settings are read-only, and top-bar global search/notifications are placeholders.
