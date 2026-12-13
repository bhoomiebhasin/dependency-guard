import mongoose from 'mongoose'
import Project from '../models/Project.js'
import Dependency from '../models/Dependency.js'

const MAX_FILE_SIZE = 1024 * 1024
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

function parseDependencySection(section, dependencyType, sectionName) {
  if (section === undefined) return []
  if (!isObject(section)) throw new Error(`${sectionName} must be a JSON object.`)

  return Object.entries(section).map(([packageName, versionRange]) => {
    const name = packageName.trim()
    if (!name || name.length > 214 || /\s/.test(name)) throw new Error(`Invalid package name: ${packageName}`)
    if (typeof versionRange !== 'string' || !versionRange.trim() || versionRange.trim().length > 256) {
      throw new Error(`Invalid declared version range for ${name}.`)
    }

    return { packageName: name, declaredVersionRange: versionRange.trim(), dependencyType }
  })
}

export async function listProjectDependencies(req, res) {
  const { projectId } = req.params
  if (!mongoose.isObjectIdOrHexString(projectId)) return res.status(400).json({ success: false, message: 'Invalid project ID.' })
  try {
    const project = await Project.findOne({ _id: projectId, owner: req.userId }).select('_id').lean()
    if (!project) return res.status(404).json({ success: false, message: 'Project not found.' })
    const data = await Dependency.find({ projectId }).sort({ packageName: 1, dependencyType: 1 }).lean()
    return res.status(200).json({ success: true, data })
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to load dependencies.' })
  }
}

export async function uploadPackageJson(req, res) {
  const { projectId } = req.params
  if (!mongoose.isObjectIdOrHexString(projectId)) return res.status(400).json({ success: false, message: 'Invalid project ID.' })
  if (!req.file) return res.status(400).json({ success: false, message: 'Choose a package.json file to upload.' })
  if (req.file.originalname.toLowerCase() !== 'package.json') {
    return res.status(400).json({ success: false, message: 'The uploaded file must be named package.json.' })
  }
  if (req.file.size > MAX_FILE_SIZE) return res.status(413).json({ success: false, message: 'package.json must be 1 MB or smaller.' })

  let manifest
  try {
    const contents = req.file.buffer.toString('utf8').replace(/^\uFEFF/, '')
    manifest = JSON.parse(contents)
    if (!isObject(manifest)) throw new Error('The JSON root must be an object.')
    const production = parseDependencySection(manifest.dependencies, 'production', 'dependencies')
    const development = parseDependencySection(manifest.devDependencies, 'development', 'devDependencies')
    manifest = [...production, ...development]
  } catch (error) {
    return res.status(400).json({ success: false, message: `Invalid package.json: ${error.message}` })
  }

  try {
    const project = await Project.findOne({ _id: projectId, owner: req.userId }).select('_id').lean()
    if (!project) return res.status(404).json({ success: false, message: 'Project not found.' })

    const dependencies = manifest.map((dependency) => ({
      ...dependency,
      projectId: project._id,
      installedVersion: null,
      latestVersion: null,
      status: 'unknown',
    }))

    // Atomically replace this project's previous manifest-derived dependency set.
    const session = await mongoose.startSession()
    try {
      await session.withTransaction(async () => {
        await Dependency.deleteMany({ projectId: project._id }, { session })
        if (dependencies.length) await Dependency.insertMany(dependencies, { session, ordered: true })
      })
    } finally {
      await session.endSession()
    }

    const productionCount = dependencies.filter((item) => item.dependencyType === 'production').length
    const developmentCount = dependencies.length - productionCount
    return res.status(200).json({
      success: true,
      message: 'Dependencies extracted and replaced from package.json.',
      data: { projectId, totalDependencies: dependencies.length, productionCount, developmentCount, dependencies },
    })
  } catch (error) {
    if (error.name === 'ValidationError') {
      const invalidFields = Object.values(error.errors).map(({ path, kind }) => ({ path, kind }))
      console.error('Dependency document validation failed.', invalidFields)
      return res.status(400).json({
        success: false,
        message: `Dependency data failed validation: ${invalidFields.map(({ path, kind }) => `${path} (${kind})`).join(', ')}.`,
      })
    }
    console.error('Dependency upload persistence failed.', { name: error.name, code: error.code, codeName: error.codeName })
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'Duplicate dependency record detected.' })
    return res.status(500).json({ success: false, message: 'Unable to save extracted dependencies.' })
  }
}
