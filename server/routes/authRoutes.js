import { Router } from 'express'
import { login, logout, profile, register } from '../controllers/authController.js'
import requireAuth from '../middleware/requireAuth.js'
import { rateLimit } from 'express-rate-limit'

const authAttemptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Try again later.' },
})

const router = Router()

router.post('/register', authAttemptLimiter, register)
router.post('/login', authAttemptLimiter, login)
router.post('/logout', logout)
router.get('/profile', requireAuth, profile)

export default router
