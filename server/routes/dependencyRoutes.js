import { Router } from 'express'
import requireAuth from '../middleware/requireAuth.js'
import { receivePackageJson } from '../middleware/packageJsonUpload.js'
import { analyzeDependencies, listDependencies, listProjectDependencies, uploadPackageJson, uploadPackageLock } from '../controllers/dependencyController.js'

const router = Router()

router.use(requireAuth)
router.get('/', listDependencies)
router.post('/analyze', analyzeDependencies)
router.get('/project/:projectId', listProjectDependencies)
router.post('/upload/:projectId', receivePackageJson, uploadPackageJson)
router.post('/upload-lock/:projectId', receivePackageJson, uploadPackageLock)

export default router
