import { Router } from 'express'
import requireAuth from '../middleware/requireAuth.js'
import { getDashboardAnalytics } from '../controllers/analyticsController.js'

const router = Router()
router.use(requireAuth)
router.get('/dashboard', getDashboardAnalytics)
export default router
