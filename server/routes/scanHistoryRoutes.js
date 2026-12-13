import { Router } from 'express'
import requireAuth from '../middleware/requireAuth.js'
import { listScanHistory } from '../controllers/scanHistoryController.js'

const router = Router()
router.use(requireAuth)
router.get('/', listScanHistory)
export default router
