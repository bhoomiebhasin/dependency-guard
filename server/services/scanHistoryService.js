import Vulnerability from '../models/Vulnerability.js'

const SUCCESSFUL_VERSION_STATUSES = new Set(['up-to-date', 'update-available'])

export function getVersionAnalysisStatus(results) {
  if (results.every((result) => SUCCESSFUL_VERSION_STATUSES.has(result.status))) return 'completed'
  if (results.some((result) => SUCCESSFUL_VERSION_STATUSES.has(result.status))) return 'partial'
  return results.length ? 'failed' : 'completed'
}

export async function buildVersionAnalysisHistory(projects, dependencies, analyses, scanDate = new Date()) {
  const records = []
  const analysisByDependency = new Map(dependencies.map((dependency, index) => [dependency._id.toString(), analyses[index]]))
  const findingCounts = await Vulnerability.aggregate([
    { $match: { projectId: { $in: projects.map((project) => project._id) } } },
    { $group: { _id: { projectId: '$projectId', packageName: '$packageName', osvId: '$osvId' } } },
    { $group: { _id: '$_id.projectId', total: { $sum: 1 } } },
  ])
  const findingsByProject = new Map(findingCounts.map((item) => [item._id.toString(), item.total]))
  for (const project of projects) {
    const projectDependencies = dependencies.filter((dependency) => dependency.projectId.toString() === project._id.toString())
    const projectResults = projectDependencies.map((dependency) => analysisByDependency.get(dependency._id.toString()))
    const versionAnalysisStatus = getVersionAnalysisStatus(projectResults)

    records.push({
      projectId: project._id,
      scanDate,
      scanType: 'dependency-analysis',
      totalDependencies: projectDependencies.length,
      outdatedCount: projectResults.filter((result) => ['update-available', 'outdated'].includes(result.status)).length,
      vulnerabilityCount: findingsByProject.get(project._id.toString()) || 0,
      healthScore: null,
      scanStatus: versionAnalysisStatus,
      versionAnalysisStatus,
      vulnerabilityScanStatus: 'not-run',
      failedDependencyCount: projectResults.filter((result) => !SUCCESSFUL_VERSION_STATUSES.has(result.status)).length,
    })
  }
  return records
}
