const REGISTRY_URL = 'https://registry.npmjs.org'
const CACHE_TTL_MS = 10 * 60 * 1000
const MAX_CACHE_ENTRIES = 500
const metadataCache = new Map()
const inFlightRequests = new Map()

function cacheMetadata(packageName, result) {
  if (metadataCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = metadataCache.keys().next().value
    if (oldestKey) metadataCache.delete(oldestKey)
  }
  metadataCache.set(packageName, { result, expiresAt: Date.now() + CACHE_TTL_MS })
}

export async function getLatestPublishedVersion(packageName) {
  const cached = metadataCache.get(packageName)
  if (cached?.expiresAt > Date.now()) return cached.result
  if (cached) metadataCache.delete(packageName)
  if (inFlightRequests.has(packageName)) return inFlightRequests.get(packageName)

  const request = fetchPackageMetadata(packageName)
  inFlightRequests.set(packageName, request)
  try {
    return await request
  } finally {
    inFlightRequests.delete(packageName)
  }
}

async function fetchPackageMetadata(packageName) {
  // Encode scoped names as one path segment, e.g. @scope%2Fpackage.
  const encodedName = encodeURIComponent(packageName)
  try {
    const response = await fetch(`${REGISTRY_URL}/${encodedName}`, {
      headers: { Accept: 'application/vnd.npm.install-v1+json' },
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) {
      const unavailable = { available: false }
      cacheMetadata(packageName, unavailable)
      return unavailable
    }

    const metadata = await response.json()
    const latestVersion = metadata['dist-tags']?.latest
    const versions = Object.keys(metadata.versions || {})
    if (typeof latestVersion !== 'string' || versions.length === 0) {
      const unavailable = { available: false }
      cacheMetadata(packageName, unavailable)
      return unavailable
    }

    const result = { available: true, latestVersion, versions }
    cacheMetadata(packageName, result)
    return result
  } catch {
    const unavailable = { available: false }
    cacheMetadata(packageName, unavailable)
    return unavailable
  }
}
