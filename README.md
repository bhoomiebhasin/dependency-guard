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
