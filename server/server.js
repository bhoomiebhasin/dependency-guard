import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import connectDB from './config/db.js'
import databaseRoutes from './routes/databaseRoutes.js'
import authRoutes from './routes/authRoutes.js'
import projectRoutes from './routes/projectRoutes.js'
import dependencyRoutes from './routes/dependencyRoutes.js'
import migrateDependencyIndexes from './utils/migrateDependencyIndexes.js'
import migrateVulnerabilityIndexes from './utils/migrateVulnerabilityIndexes.js'
import analyticsRoutes from './routes/analyticsRoutes.js'
import scanHistoryRoutes from './routes/scanHistoryRoutes.js'
import vulnerabilityRoutes from './routes/vulnerabilityRoutes.js'

const app = express()
const port = process.env.PORT || 5000

app.disable('x-powered-by')
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }))
app.use(express.json({ limit: '10kb' }))
app.use(cookieParser())
app.get('/api/health', (_req, res) => res.json({ status: 'ok', message: 'DependencyGuard API is running' }))
app.use('/api/database', databaseRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/projects', projectRoutes)
app.use('/api/dependencies', dependencyRoutes)
app.use('/api/vulnerabilities', vulnerabilityRoutes)
app.use('/api/analytics', analyticsRoutes)
app.use('/api/scans', scanHistoryRoutes)
app.use((error, _req, res, _next) => {
  if (res.headersSent) return
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Request body contains invalid JSON.' })
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request body is too large.' })
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500 ? error.status : 500
  return res.status(status).json({ message: status === 500 ? 'Unexpected server error.' : 'Invalid request.' })
})

// Report configuration errors separately from database connection errors.
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('Configuration error: JWT_SECRET must be set to a random value of at least 32 characters in server/.env.')
  process.exit(1)
}

// Do not accept requests until the database is reachable.
try {
  await connectDB()
  await migrateDependencyIndexes()
  await migrateVulnerabilityIndexes()
  app.listen(port, () => console.log(`DependencyGuard API listening on port ${port}`))
} catch (error) {
  console.error('Database connection failed. Server was not started.', error.message)
  process.exit(1)
}
