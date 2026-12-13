# DependencyGuard

DependencyGuard is a MERN application foundation for analysing npm dependencies, tracking outdated packages, and identifying known vulnerabilities. This milestone establishes the monorepo and app shells only; authentication, database models, and product features are not implemented.

## Requirements

Node.js and npm.

## Run the backend

```sh
cd server
npm install
npm run dev
```

The API listens on `http://localhost:5000` by default. Check `GET http://localhost:5000/api/health`. Copy `.env.example` to `.env` when configuring local environment values; the health endpoint needs no secrets.

## Run the frontend

In a separate terminal:

```sh
cd client
npm install
npm run dev
```

Vite prints the local URL (normally `http://localhost:5173`). Tailwind CSS is integrated through `@tailwindcss/vite` and imported from `src/index.css`.

## Configuration overview

- `client/vite.config.js`: Vite React and Tailwind plugins.
- `client/src/main.jsx`: browser entry point and React mount.
- `client/src/App.jsx`: router-wrapped initial application shell.
- `server/package.json`: backend scripts and ES module declaration.
- `server/server.js`: Express setup, health endpoint, and HTTP listener.
- `server/.env.example`: placeholders for future local configuration.
- `.gitignore`: excludes dependencies, build output, and real environment files.

## MongoDB and data models

The backend uses **Mongoose**, an ODM (object-document mapper) for MongoDB. It lets the application describe the shape of its documents in JavaScript, validates data before saving, and makes relationships between collections easier to work with. A **schema** is that set of field definitions, types, defaults, and validation rules; Mongoose uses it to create a model for a MongoDB collection.

Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` to your MongoDB Atlas connection string. The API connects before listening for requests and exits with an error if the URI is missing or the connection fails. Connection state is logged in the server terminal. The database status endpoint is `GET http://localhost:5000/api/database/health`.

### Collection relationships

- A **User** owns projects. `Project.owner` stores a reference to the user's MongoDB document ID (`ObjectId`).
- A **Project** has dependencies and scan-history entries. `Dependency.projectId` and `ScanHistory.projectId` store references to that project.
- These are references rather than embedded copies: one project can have many dependency documents and many scan records, and Mongoose can populate a reference to retrieve the related document when needed.

The models currently define structure and validation only; they do not implement authentication, database APIs for CRUD, or dependency analysis.

## Authentication

The API supports `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/profile` (protected), and `POST /api/auth/logout`. Registration validates input and hashes passwords with bcrypt before storing them. Login compares the submitted password with the hash and issues a signed, seven-day JWT in an HTTP-only, `SameSite=Lax` cookie. The token is not returned to JavaScript; the auth middleware verifies the cookie before allowing profile requests. Passwords and tokens are not logged or included in API responses.

Set `JWT_SECRET` in `server/.env` to a random secret of at least 32 characters. `CLIENT_ORIGIN` must match the local frontend origin (default `http://localhost:5173`). Vite proxies `/api` requests to the backend during local development, and Axios sends cookies with requests.

Major authentication files:

- `server/controllers/authController.js`: validates registration/login, hashes and checks passwords, issues sessions, returns safe profile data, and clears sessions.
- `server/routes/authRoutes.js`: maps the auth URLs to controller actions.
- `server/middleware/requireAuth.js`: verifies the HTTP-only JWT cookie and provides shared cookie settings.
- `server/models/User.js`: validates user data and excludes the password hash from normal queries.
- `server/server.js`: configures CORS, JSON/cookie parsing, auth routes, and required startup configuration.
- `client/src/services/api.js`: Axios client configured for cookie credentials and API error messages.
- `client/src/context/AuthContext.jsx`: restores the current profile and provides login, registration, and logout state/actions.
- `client/src/components/AuthRoutes.jsx`: redirects unauthenticated users to login and authenticated users away from auth pages.
- `client/src/pages/AuthPage.jsx`: shared login and registration forms.
- `client/src/App.jsx` and `client/src/main.jsx`: route definitions and auth provider setup.

For local development, run the backend and frontend in separate terminals. Visit `/register` to create an account; successful login/registration takes you to the dashboard, and logout returns you to `/login`.

## Dashboard analytics and health indicator

The dashboard reads owner-scoped project, dependency, OSV finding, and scan-status data from MongoDB through `GET /api/analytics/dashboard`. Vulnerability counts and severity distribution count unique `(project, package, OSV advisory)` findings; vulnerable-dependency counts deduplicate resolved dependency IDs associated with those findings.

The **DependencyGuard health indicator** is application-defined, not an industry-standard security score. For a complete scan, the raw score is:

```text
100 - 25C - 15H - 8M - 3L - 2O - 0.5(25PC + 15PH + 8PM + 3PL)
```

`C/H/M/L` are unique confirmed advisories by severity; `PC/PH/PM/PL` are potential range-overlap advisories by severity; `O` is the count of outdated dependency entries. The result is clamped to `0–100`. Potential matches receive half severity weight because a declared range does not establish the installed version. The score is withheld when scans or version analysis are incomplete, or a finding has no usable severity.
