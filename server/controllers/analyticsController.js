import Project from '../models/Project.js'
import Dependency from '../models/Dependency.js'
import Vulnerability from '../models/Vulnerability.js'
import VulnerabilityScan from '../models/VulnerabilityScan.js'

const SEVERITY_WEIGHTS = { critical: 25, high: 15, medium: 8, low: 3 }
const POTENTIAL_MATCH_FACTOR = 0.5
const OUTDATED_DEPENDENCY_WEIGHT = 2

function statusCounts(dependencies) {
  const counts = { 'up-to-date': 0, 'update-available': 0, vulnerable: 0, 'potentially-affected': 0, 'invalid-version': 0, 'unable-to-retrieve': 0, unknown: 0 }
  for (const dependency of dependencies) {
    const status = dependency.vulnerabilityStatus === 'confirmed-vulnerable'
      ? 'vulnerable'
      : dependency.vulnerabilityStatus === 'potentially-affected'
        ? 'potentially-affected'
        : dependency.status === 'outdated' ? 'update-available' : dependency.status
    counts[Object.hasOwn(counts, status) ? status : 'unknown'] += 1
  }
  return counts
}

function getProjectScan(dependencies) {
  const scanned = dependencies.filter((dependency) => dependency.vulnerabilityScannedAt)
  if (!scanned.length) return { scanStatus: 'not-run', scanDate: null }
  const scanDate = new Date(Math.max(...scanned.map((dependency) => new Date(dependency.vulnerabilityScannedAt).getTime())))
  const states = new Set(scanned.map((dependency) => dependency.vulnerabilityScanStatus))
  const allDependenciesScanned = scanned.length === dependencies.length
  const scanStatus = allDependenciesScanned && states.size === 1 && states.has('completed') ? 'completed' : 'partial'
  return { scanStatus, scanDate }
}

export async function getDashboardAnalytics(req, res) {
  try {
    const projects = await Project.find({ owner: req.userId }).sort({ name: 1 }).lean()
    const projectIds = projects.map((project) => project._id)
    const [dependencies, findings, scanHistory] = await Promise.all([
      Dependency.find({ projectId: { $in: projectIds } }).lean(),
      Vulnerability.find({ projectId: { $in: projectIds } }).lean(),
      VulnerabilityScan.find({ owner: req.userId }).sort({ scanDate: -1 }).limit(5).populate('projectId', 'name').lean(),
    ])
    const latestScan = scanHistory[0] || null

    const dependencyIds = new Set(dependencies.map((dependency) => dependency._id.toString()))
    const vulnerableDependencyIds = new Set()
    for (const finding of findings) {
      for (const dependencyId of [finding.dependencyId, ...(finding.relatedDependencyIds || [])]) {
        if (dependencyId && dependencyIds.has(dependencyId.toString())) vulnerableDependencyIds.add(dependencyId.toString())
      }
    }

    const outdatedDependencies = dependencies.filter((dependency) => ['update-available', 'outdated'].includes(dependency.status)).length
    const severityDistribution = { critical: 0, high: 0, medium: 0, low: 0, unknown: 0 }
    let weightedVulnerabilityPenalty = 0
    let hasUnknownSeverity = false
    for (const finding of findings) {
      const severity = Object.hasOwn(severityDistribution, finding.severity) ? finding.severity : 'unknown'
      severityDistribution[severity] += 1
      const weight = SEVERITY_WEIGHTS[severity]
      if (weight === undefined) {
        hasUnknownSeverity = true
        continue
      }
      weightedVulnerabilityPenalty += weight * (finding.findingStatus === 'potentially-affected' ? POTENTIAL_MATCH_FACTOR : 1)
    }

    const dependencyStatusDistribution = statusCounts(dependencies)
    const versionAnalysisComplete = dependencies.every((dependency) =>
      dependency.analyzedAt && ['up-to-date', 'update-available', 'outdated', 'vulnerable'].includes(dependency.status),
    )
    const vulnerabilityScanComplete = Boolean(
      projects.length > 0 &&
      latestScan?.scanStatus === 'completed' &&
      latestScan.totalDependencies === dependencies.length &&
      dependencies.every((dependency) => dependency.vulnerabilityScanStatus === 'completed'),
    )
    const healthScoreReasons = []
    if (!vulnerabilityScanComplete) healthScoreReasons.push('A complete vulnerability scan for the current dependency set is not available.')
    if (!versionAnalysisComplete) healthScoreReasons.push('One or more dependencies have not completed version analysis.')
    if (hasUnknownSeverity) healthScoreReasons.push('At least one finding has no usable severity, so its risk weight is unknown.')
    const healthScoreCaveats = latestScan?.declaredRangeCount > 0
      ? ['Some vulnerabilities are potential matches based on declared ranges, not confirmed installed-version findings.']
      : []

    const healthScore = healthScoreReasons.length
      ? null
      : Math.max(0, Math.min(100, Math.round(100 - weightedVulnerabilityPenalty - outdatedDependencies * OUTDATED_DEPENDENCY_WEIGHT)))

    const dependenciesByProject = new Map(projects.map((project) => [project._id.toString(), []]))
    for (const dependency of dependencies) dependenciesByProject.get(dependency.projectId.toString())?.push(dependency)
    const projectSummaries = projects.map((project) => {
      const projectDependencies = dependenciesByProject.get(project._id.toString()) || []
      const projectDependencyIds = new Set(projectDependencies.map((dependency) => dependency._id.toString()))
      const projectFindings = findings.filter((finding) => finding.projectId.toString() === project._id.toString())
      const projectVulnerableIds = new Set(projectFindings.flatMap((finding) => [finding.dependencyId, ...(finding.relatedDependencyIds || [])]
        .filter((dependencyId) => dependencyId && projectDependencyIds.has(dependencyId.toString())).map((dependencyId) => dependencyId.toString())))
      const projectOutdatedCount = projectDependencies.filter((dependency) => ['update-available', 'outdated'].includes(dependency.status)).length
      const scan = getProjectScan(projectDependencies)
      const reasons = []
      if (projectOutdatedCount) reasons.push(`${projectOutdatedCount} update${projectOutdatedCount===1?'':'s'} available`)
      if (projectVulnerableIds.size) reasons.push(`${projectVulnerableIds.size} affected dependenc${projectVulnerableIds.size===1?'y':'ies'}`)
      if (scan.scanStatus !== 'completed') reasons.push(scan.scanStatus === 'not-run' ? 'not scanned' : 'scan incomplete')
      return {
        _id: project._id,
        name: project.name,
        dependencyCount: projectDependencies.length,
        outdatedCount: projectOutdatedCount,
        vulnerableDependencyCount: projectVulnerableIds.size,
        scanStatus: scan.scanStatus,
        lastScanDate: scan.scanDate,
        attentionReasons: reasons,
      }
    })

    const recentScans = scanHistory.map((scan) => ({
      _id: scan._id,
      name: scan.projectId?.name || 'Workspace scan',
      dependencyCount: scan.totalDependencies,
      scanStatus: scan.scanStatus,
      lastScanDate: scan.scanDate,
      checkedDependencies: scan.checkedDependencies,
      failedDependencies: scan.failedDependencies,
    }))

    return res.status(200).json({
      success: true,
      data: {
        totalProjects: projects.length,
        totalDependencies: dependencies.length,
        outdatedDependencies,
        vulnerableDependencies: vulnerableDependencyIds.size,
        uniqueAdvisories: findings.length,
        healthScore,
        healthScoreStatus: healthScore === null ? 'incomplete' : 'complete',
        healthScoreReasons,
        healthScoreCaveats,
        healthFormula: 'max(0, min(100, 100 - 25*C - 15*H - 8*M - 3*L - 0.5*(25*PC + 15*PH + 8*PM + 3*PL) - 2*O))',
        scoreWeights: { ...SEVERITY_WEIGHTS, potentialMatchFactor: POTENTIAL_MATCH_FACTOR, outdatedDependency: OUTDATED_DEPENDENCY_WEIGHT },
        severityDistribution,
        dependencyStatusDistribution,
        latestVulnerabilityScan: latestScan ? {
          scanStatus: latestScan.scanStatus,
          scanDate: latestScan.scanDate,
          checkedDependencies: latestScan.checkedDependencies,
          failedDependencies: latestScan.failedDependencies,
          insufficientVersionCount: latestScan.insufficientVersionCount,
          resolvedVersionCount: latestScan.resolvedVersionCount,
          declaredRangeCount: latestScan.declaredRangeCount,
        } : null,
        recentScans,
        projectsRequiringAttention: projectSummaries.filter((project) => project.attentionReasons.length > 0).slice(0, 5),
      },
    })
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to load dashboard analytics.' })
  }
}
