import mongoose from 'mongoose'
import Project from '../models/Project.js'
import Dependency from '../models/Dependency.js'
import Vulnerability from '../models/Vulnerability.js'
import ScanHistory from '../models/ScanHistory.js'
import { analyzeDependency, mapWithConcurrency } from '../services/dependencyAnalysisService.js'
import { buildVersionAnalysisHistory } from '../services/scanHistoryService.js'

const MAX_FILE_SIZE = 1024 * 1024
const MAX_LOCK_FILE_SIZE = 5 * 1024 * 1024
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

function packageNameFromLockPath(packagePath, entry) {
  if (typeof entry.name === 'string' && entry.name.trim()) return entry.name.trim()
  const marker = packagePath.lastIndexOf('node_modules/')
  if (marker < 0) return null
  const parts = packagePath.slice(marker + 'node_modules/'.length).split('/')
  return parts[0]?.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
}

function parsePackageLock(lockfile) {
  if (!isObject(lockfile)) throw new Error('The JSON root must be an object.')
  if (![2, 3].includes(lockfile.lockfileVersion)) throw new Error('Only package-lock.json versions 2 and 3 are supported.')
  if (!isObject(lockfile.packages)) throw new Error('This lockfile does not contain the npm packages map required for version extraction.')

  const root = isObject(lockfile.packages['']) ? lockfile.packages[''] : {}
  const production = new Map(Object.entries(isObject(root.dependencies) ? root.dependencies : {}))
  const development = new Map(Object.entries(isObject(root.devDependencies) ? root.devDependencies : {}))
  const records = new Map()
  let unresolvedCount = 0

  for (const [packagePath, entry] of Object.entries(lockfile.packages)) {
    if (!packagePath || !packagePath.includes('node_modules/') || !isObject(entry) || entry.link === true) continue
    const packageName = packageNameFromLockPath(packagePath, entry)
    if (!packageName || typeof entry.version !== 'string' || !entry.version.trim()) {
      unresolvedCount += 1
      continue
    }

    const isTopLevelPackage = packagePath === `node_modules/${packageName}`
    const isDirectProduction = isTopLevelPackage && production.has(packageName)
    const isDirectDevelopment = isTopLevelPackage && development.has(packageName)
    const dependencyType = isDirectProduction
      ? 'production'
      : isDirectDevelopment
        ? 'development'
        : entry.dev === true ? 'development' : 'production'
    const directRange = isDirectProduction
      ? production.get(packageName)
      : isDirectDevelopment ? development.get(packageName) : null
    const declaredVersionRange = typeof directRange === 'string' ? directRange : null
    const key = `${packageName}|${entry.version.trim()}|${dependencyType}`
    if (!records.has(key)) records.set(key, {
      packageName,
      installedVersion: entry.version.trim(),
      declaredVersionRange,
      dependencyType,
      lockfilePath: packagePath,
    })
  }

  return { dependencies: [...records.values()], unresolvedCount, lockfileVersion: lockfile.lockfileVersion }
}

async function replaceProjectDependencies(projectId, parsedDependencies) {
  const dependencies = parsedDependencies.map((dependency) => ({
    ...dependency,
    projectId,
    latestVersion: null,
    latestCompatibleVersion: null,
    status: 'unknown',
    vulnerabilityScanStatus: 'not-run',
    vulnerabilityStatus: 'not-scanned',
  }))
  const session = await mongoose.startSession()
  try {
    await session.withTransaction(async () => {
      await Vulnerability.deleteMany({ projectId }, { session })
      await Dependency.deleteMany({ projectId }, { session })
      if (dependencies.length) await Dependency.insertMany(dependencies, { session, ordered: true })
    })
  } finally {
    await session.endSession()
  }
  return dependencies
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

export async function listDependencies(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50))
  try {
    const projects = await Project.find({ owner: req.userId }).select('_id name').lean()
    const projectNames = new Map(projects.map((project) => [project._id.toString(), project.name]))
    const projectIds = projects.map((project) => project._id)
    const filter = { projectId: { $in: projectIds } }
    if (req.query.projectId) {
      if (!mongoose.isObjectIdOrHexString(req.query.projectId)) return res.status(400).json({ success: false, message: 'Invalid project ID.' })
      if (!projectNames.has(req.query.projectId)) return res.status(404).json({ success: false, message: 'Project not found.' })
      filter.projectId = req.query.projectId
    }
    if (['up-to-date', 'update-available', 'invalid-version', 'unable-to-retrieve', 'unknown'].includes(req.query.status)) filter.status = req.query.status
    if (['production', 'development'].includes(req.query.dependencyType)) filter.dependencyType = req.query.dependencyType
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const escapedSearch = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.packageName = { $regex: escapedSearch, $options: 'i' }
    }
    const [dependencies, total] = await Promise.all([
      Dependency.find(filter).sort({ packageName: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      Dependency.countDocuments(filter),
    ])
    const data = dependencies.map((dependency) => ({ ...dependency, projectName: projectNames.get(dependency.projectId.toString()) || 'Project' }))
    return res.status(200).json({ success: true, data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } })
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to load dependencies.' })
  }
}

export async function analyzeDependencies(req, res) {
  try {
    const projects = await Project.find({ owner: req.userId }).select('_id').lean()
    const projectIds = projects.map((project) => project._id)
    const dependencies = await Dependency.find({ projectId: { $in: projectIds } })
    const analyses = await mapWithConcurrency(dependencies, 5, async (dependency) => {
      try {
        return await analyzeDependency(dependency)
      } catch {
        return { latestVersion: null, latestCompatibleVersion: null, analysisBasis: dependency.installedVersion ? 'installed-version' : 'declared-range', status: 'unable-to-retrieve', analyzedAt: new Date() }
      }
    })

    const scanDate = new Date()
    const historyRecords = await buildVersionAnalysisHistory(projects, dependencies, analyses, scanDate)
    const session = await mongoose.startSession()
    try {
      await session.withTransaction(async () => {
        if (dependencies.length) await Dependency.bulkWrite(dependencies.map((dependency, index) => ({
          updateOne: {
            filter: { _id: dependency._id, projectId: dependency.projectId },
            update: { $set: analyses[index] },
          },
        })), { session })
        if (historyRecords.length) await ScanHistory.insertMany(historyRecords, { session, ordered: true })
      })
    } finally {
      await session.endSession()
    }
    const summary = analyses.reduce((counts, result) => {
      counts[result.status] = (counts[result.status] || 0) + 1
      return counts
    }, {})
    return res.status(200).json({ success: true, data: { analyzed: dependencies.length, summary, scanCount: historyRecords.length }, message: 'Dependency version analysis completed and scan history recorded.' })
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to analyze dependencies.' })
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

    const dependencies = await replaceProjectDependencies(project._id, manifest)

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

export async function uploadPackageLock(req, res) {
  const { projectId } = req.params
  if (!mongoose.isObjectIdOrHexString(projectId)) return res.status(400).json({ success: false, message: 'Invalid project ID.' })
  if (!req.file) return res.status(400).json({ success: false, message: 'Choose a package-lock.json file to upload.' })
  if (req.file.originalname.toLowerCase() !== 'package-lock.json') {
    return res.status(400).json({ success: false, message: 'The uploaded file must be named package-lock.json.' })
  }
  if (req.file.size > MAX_LOCK_FILE_SIZE) return res.status(413).json({ success: false, message: 'package-lock.json must be 5 MB or smaller.' })

  let parsed
  try {
    const contents = req.file.buffer.toString('utf8').replace(/^\uFEFF/, '')
    parsed = parsePackageLock(JSON.parse(contents))
  } catch (error) {
    return res.status(400).json({ success: false, message: `Invalid package-lock.json: ${error.message}` })
  }

  try {
    const project = await Project.findOne({ _id: projectId, owner: req.userId }).select('_id').lean()
    if (!project) return res.status(404).json({ success: false, message: 'Project not found.' })
    const dependencies = await replaceProjectDependencies(project._id, parsed.dependencies)
    const productionCount = dependencies.filter((item) => item.dependencyType === 'production').length
    return res.status(200).json({
      success: true,
      message: 'Resolved dependencies extracted and replaced from package-lock.json.',
      data: {
        projectId,
        lockfileVersion: parsed.lockfileVersion,
        totalDependencies: dependencies.length,
        productionCount,
        developmentCount: dependencies.length - productionCount,
        unresolvedCount: parsed.unresolvedCount,
        dependencies,
      },
    })
  } catch (error) {
    console.error('Lockfile dependency persistence failed.', { name: error.name, code: error.code, codeName: error.codeName })
    return res.status(500).json({ success: false, message: 'Unable to save resolved dependencies.' })
  }
}
