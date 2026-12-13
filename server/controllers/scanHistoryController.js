import mongoose from 'mongoose'
import Project from '../models/Project.js'
import ScanHistory from '../models/ScanHistory.js'

async function getHistory(req, res, projectId) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50))
  const scanType = req.query.scanType
  if (scanType && !['dependency-analysis', 'vulnerability-analysis'].includes(scanType)) {
    return res.status(400).json({ success: false, message: 'Invalid scan type.' })
  }

  try {
    const projects = await Project.find({ owner: req.userId }).select('_id').lean()
    const projectIds = projects.map((project) => project._id)
    if (projectId) {
      if (!mongoose.isObjectIdOrHexString(projectId)) return res.status(400).json({ success: false, message: 'Invalid project ID.' })
      if (!projectIds.some((id) => id.toString() === projectId)) return res.status(404).json({ success: false, message: 'Project not found.' })
    }

    const filter = { projectId: projectId || { $in: projectIds } }
    if (scanType) filter.scanType = scanType
    const [records, total, latestScan, comparisonScans] = await Promise.all([
      ScanHistory.find(filter).sort({ scanDate: -1 }).skip((page - 1) * limit).limit(limit).populate('projectId', 'name').lean(),
      ScanHistory.countDocuments(filter),
      ScanHistory.findOne(filter).sort({ scanDate: -1 }).populate('projectId', 'name').lean(),
      projectId
        ? ScanHistory.find(filter).sort({ scanDate: -1 }).limit(scanType ? 2 : 1).lean()
        : Promise.resolve([]),
    ])

    const current = comparisonScans[0] || null
    const previous = current
      ? scanType
        ? comparisonScans[1] || null
        : await ScanHistory.findOne({ ...filter, scanType: current.scanType, scanDate: { $lt: current.scanDate } }).sort({ scanDate: -1 }).lean()
      : null
    const comparison = current && previous ? {
      currentScanId: current._id,
      previousScanId: previous._id,
      currentScanDate: current.scanDate,
      previousScanDate: previous.scanDate,
      healthScoreChange: typeof current.healthScore === 'number' && typeof previous.healthScore === 'number'
        ? current.healthScore - previous.healthScore : null,
      outdatedChange: current.outdatedCount - previous.outdatedCount,
      vulnerabilityChange: current.vulnerabilityCount - previous.vulnerabilityCount,
      currentHealthScore: current.healthScore,
      previousHealthScore: previous.healthScore,
    } : null

    return res.status(200).json({
      success: true,
      data: records,
      latestScan,
      comparison,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to load scan history.' })
  }
}

export function listScanHistory(req, res) {
  return getHistory(req, res, req.query.projectId)
}

export function listProjectScanHistory(req, res) {
  return getHistory(req, res, req.params.id)
}
