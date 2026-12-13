const SEVERITY_WEIGHTS = { critical: 25, high: 15, medium: 8, low: 3 }
const POTENTIAL_MATCH_FACTOR = 0.5
const OUTDATED_DEPENDENCY_WEIGHT = 2
const COMPLETED_VERSION_STATUSES = new Set(['up-to-date', 'update-available', 'outdated', 'vulnerable'])

export default function calculateHealthScore({ dependencies, findings, vulnerabilityScanComplete }) {
  const versionAnalysisComplete = dependencies.every((dependency) =>
    dependency.analyzedAt && COMPLETED_VERSION_STATUSES.has(dependency.status),
  )
  const severityDistribution = { critical: 0, high: 0, medium: 0, low: 0, unknown: 0 }
  const outdatedCount = dependencies.filter((dependency) => ['update-available', 'outdated'].includes(dependency.status)).length
  let vulnerabilityPenalty = 0
  let hasUnknownSeverity = false

  for (const finding of findings) {
    const severity = Object.hasOwn(severityDistribution, finding.severity) ? finding.severity : 'unknown'
    severityDistribution[severity] += 1
    const weight = SEVERITY_WEIGHTS[severity]
    if (weight === undefined) {
      hasUnknownSeverity = true
      continue
    }
    vulnerabilityPenalty += weight * (finding.findingStatus === 'potentially-affected' ? POTENTIAL_MATCH_FACTOR : 1)
  }

  const reasons = []
  if (!vulnerabilityScanComplete) reasons.push('A complete vulnerability scan for this dependency set is not available.')
  if (!versionAnalysisComplete) reasons.push('One or more dependencies have not completed version analysis.')
  if (hasUnknownSeverity) reasons.push('At least one advisory has no usable severity weight.')
  const healthScore = reasons.length
    ? null
    : Math.max(0, Math.min(100, Math.round(100 - vulnerabilityPenalty - outdatedCount * OUTDATED_DEPENDENCY_WEIGHT)))

  return {
    healthScore,
    healthScoreStatus: healthScore === null ? 'incomplete' : 'complete',
    healthScoreReasons: reasons,
    severityDistribution,
    outdatedCount,
    versionAnalysisComplete,
    weights: { ...SEVERITY_WEIGHTS, potentialMatchFactor: POTENTIAL_MATCH_FACTOR, outdatedDependency: OUTDATED_DEPENDENCY_WEIGHT },
  }
}
