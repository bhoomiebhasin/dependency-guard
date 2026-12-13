import { Router } from 'express'
import requireAuth from '../middleware/requireAuth.js'
import { createProject, deleteProject, getProject, listProjects, updateProject } from '../controllers/projectController.js'

const router = Router()

router.use(requireAuth)
router.route('/').get(listProjects).post(createProject)
router.route('/:id').get(getProject).put(updateProject).delete(deleteProject)

export default router
