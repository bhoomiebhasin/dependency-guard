import mongoose from 'mongoose'
import Project from '../models/Project.js'
import Dependency from '../models/Dependency.js'
import ScanHistory from '../models/ScanHistory.js'
import Vulnerability from '../models/Vulnerability.js'
import VulnerabilityScan from '../models/VulnerabilityScan.js'

function isObjectBody(body) {
  return body !== null && typeof body === 'object' && !Array.isArray(body)
}

function validateProjectFields(body, { partial = false } = {}) {
  if (!isObjectBody(body)) return 'Request body must be a JSON object.'
  const allowedFields = ['name', 'description', 'repositoryName']
  if (Object.keys(body).some((field) => !allowedFields.includes(field))) return 'Only name, description, and repositoryName can be changed.'
  if (!partial || Object.hasOwn(body, 'name')) {
    if (typeof body.name !== 'string' || body.name.trim().length < 1 || body.name.trim().length > 100) {
      return 'Name is required and must be no more than 100 characters.'
    }
  }
  if (Object.hasOwn(body, 'description') && (typeof body.description !== 'string' || body.description.trim().length > 500)) {
    return 'Description must be text no longer than 500 characters.'
  }
  if (Object.hasOwn(body, 'repositoryName') && (typeof body.repositoryName !== 'string' || body.repositoryName.trim().length > 200)) {
    return 'Repository name must be text no longer than 200 characters.'
  }
  if (partial && Object.keys(body).length === 0) return 'Provide at least one field to update.'
  return null
}

function validProjectId(id) {
  return mongoose.isObjectIdOrHexString(id)
}

async function getProjectSummary(project) {
  const [dependencyCount, latestScan] = await Promise.all([
    Dependency.countDocuments({ projectId: project._id }),
    ScanHistory.findOne({ projectId: project._id, scanStatus: 'completed', healthScore: { $ne: null } }).sort({ scanDate: -1 }).select('healthScore scanDate').lean(),
  ])
  return {
    ...project.toObject(),
    dependencyCount,
    healthScore: latestScan?.healthScore ?? null,
    lastScanDate: latestScan?.scanDate ?? null,
  }
}

export async function listProjects(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20))
  try {
    const filter = { owner: req.userId }
    const [projects, total] = await Promise.all([
      Project.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
      Project.countDocuments(filter),
    ])
    const data = await Promise.all(projects.map(getProjectSummary))
    return res.status(200).json({ success: true, data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } })
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to load projects.' })
  }
}

export async function createProject(req, res) {
  const validationError = validateProjectFields(req.body)
  if (validationError) return res.status(400).json({ success: false, message: validationError })
  try {
    const project = await Project.create({
      name: req.body.name.trim(),
      description: req.body.description?.trim() ?? '',
      repositoryName: req.body.repositoryName?.trim() || undefined,
      owner: req.userId,
    })
    return res.status(201).json({ success: true, data: await getProjectSummary(project), message: 'Project created.' })
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to create project.' })
  }
}

export async function getProject(req, res) {
  if (!validProjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid project ID.' })
  try {
    const project = await Project.findOne({ _id: req.params.id, owner: req.userId })
    if (!project) return res.status(404).json({ success: false, message: 'Project not found.' })
    return res.status(200).json({ success: true, data: await getProjectSummary(project) })
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to load project.' })
  }
}

export async function updateProject(req, res) {
  const validationError = validateProjectFields(req.body, { partial: true })
  if (validationError) return res.status(400).json({ success: false, message: validationError })
  if (!validProjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid project ID.' })
  try {
    const updates = {}
    for (const field of ['name', 'description', 'repositoryName']) {
      if (Object.hasOwn(req.body, field)) updates[field] = req.body[field].trim()
    }
    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, owner: req.userId },
      { $set: updates },
      { new: true, runValidators: true },
    )
    if (!project) return res.status(404).json({ success: false, message: 'Project not found.' })
    return res.status(200).json({ success: true, data: await getProjectSummary(project), message: 'Project updated.' })
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to update project.' })
  }
}

export async function deleteProject(req, res) {
  if (!validProjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid project ID.' })
  const session = await mongoose.startSession()
  try {
    let project
    await session.withTransaction(async () => {
      project = await Project.findOneAndDelete({ _id: req.params.id, owner: req.userId }, { session })
      if (!project) return
      await Dependency.deleteMany({ projectId: project._id }, { session })
      await ScanHistory.deleteMany({ projectId: project._id }, { session })
      await Vulnerability.deleteMany({ projectId: project._id }, { session })
      await VulnerabilityScan.deleteMany({ projectId: project._id }, { session })
    })
    if (!project) return res.status(404).json({ success: false, message: 'Project not found.' })
    return res.status(200).json({ success: true, data: { id: project._id }, message: 'Project deleted.' })
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to delete project.' })
  } finally {
    await session.endSession()
  }
}
