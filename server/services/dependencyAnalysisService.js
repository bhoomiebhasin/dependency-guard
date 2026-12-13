import semver from 'semver'
import { getLatestPublishedVersion } from './npmRegistryService.js'

export async function analyzeDependency(dependency) {
  const hasInstalledVersion = typeof dependency.installedVersion === 'string' && dependency.installedVersion.length > 0
  const analysisBasis = hasInstalledVersion ? 'installed-version' : 'declared-range'

  if (hasInstalledVersion && !semver.valid(dependency.installedVersion)) {
    return { latestVersion: null, latestCompatibleVersion: null, analysisBasis, status: 'invalid-version', analyzedAt: new Date() }
  }

  const declaredRange = dependency.declaredVersionRange
  if (!hasInstalledVersion && (typeof declaredRange !== 'string' || !semver.validRange(declaredRange))) {
    return { latestVersion: null, latestCompatibleVersion: null, analysisBasis, status: 'invalid-version', analyzedAt: new Date() }
  }

  const metadata = await getLatestPublishedVersion(dependency.packageName)
  if (!metadata.available || !semver.valid(metadata.latestVersion)) {
    return { latestVersion: null, latestCompatibleVersion: null, analysisBasis, status: 'unable-to-retrieve', analyzedAt: new Date() }
  }

  const latestCompatibleVersion = !hasInstalledVersion
    ? semver.maxSatisfying(metadata.versions, declaredRange)
    : null
  const isUpdateAvailable = hasInstalledVersion
    ? semver.gt(metadata.latestVersion, dependency.installedVersion)
    : !semver.satisfies(metadata.latestVersion, declaredRange)

  return {
    latestVersion: metadata.latestVersion,
    latestCompatibleVersion,
    analysisBasis,
    status: isUpdateAvailable ? 'update-available' : 'up-to-date',
    analyzedAt: new Date(),
  }
}

export async function mapWithConcurrency(items, limit, callback) {
  const results = new Array(items.length)
  let nextIndex = 0

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex++
      results[index] = await callback(items[index])
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}
