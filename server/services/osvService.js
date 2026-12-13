import semver from 'semver'

const OSV_API = 'https://api.osv.dev/v1'
const CACHE_TTL_MS = 5 * 60 * 1000
const vulnerabilityCache = new Map()
const detailCache = new Map()
const inFlightDetails = new Map()

function getCache(cache, key) {
  const entry = cache.get(key)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key)
    return null
  }
  return entry.value
}

function setCache(cache, key, value) {
  if (cache.size >= 1000) cache.delete(cache.keys().next().value)
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS })
}

function getTarget(dependency) {
  if (typeof dependency.installedVersion === 'string' && dependency.installedVersion.trim()) {
    if (!semver.valid(dependency.installedVersion)) return { invalid: true }
    const version = semver.valid(dependency.installedVersion)
    return { version, basis: 'installed-version', key: `${dependency.packageName}@${version}` }
  }
  if (typeof dependency.declaredVersionRange !== 'string' || !semver.validRange(dependency.declaredVersionRange)) return { invalid: true }

  // For a declared range, query all OSV records for the package and intersect
  // each record's affected semver ranges locally instead of treating the range as exact.
  return { version: null, range: dependency.declaredVersionRange, basis: 'declared-range', key: `${dependency.packageName}@range:${dependency.declaredVersionRange}` }
}

async function queryBatch(items) {
  const response = await fetch(`${OSV_API}/querybatch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ queries: items.map(({ dependency, target }) => ({
      package: { name: dependency.packageName, ecosystem: 'npm' },
      ...(target.version ? { version: target.version } : {}),
    })) }),
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) throw new Error(`OSV request failed with ${response.status}`)
  const data = await response.json()
  if (!Array.isArray(data.results) || data.results.length !== items.length) throw new Error('OSV returned an incomplete batch response.')
  return data.results
}

async function getVulnerabilityDetails(id) {
  const cached = getCache(detailCache, id)
  if (cached) return cached
  if (inFlightDetails.has(id)) return inFlightDetails.get(id)

  const request = (async () => {
    const response = await fetch(`${OSV_API}/vulns/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(15_000) })
    if (!response.ok) throw new Error(`OSV vulnerability detail request failed with ${response.status}`)
    const vulnerability = await response.json()
    if (!vulnerability.id) throw new Error('OSV returned an invalid vulnerability record.')
    setCache(detailCache, id, vulnerability)
    return vulnerability
  })()
  inFlightDetails.set(id, request)
  try { return await request } finally { inFlightDetails.delete(id) }
}

async function mapWithConcurrency(items, limit, callback) {
  const results = new Array(items.length)
  let cursor = 0
  await Promise.all(Array.from({ length: Math.min(items.length, limit) }, async () => {
    while (cursor < items.length) {
      const index = cursor++
      results[index] = await callback(items[index])
    }
  }))
  return results
}

export function vulnerabilityAffectsTarget(vulnerability, dependency, target) {
  const affectedEntries = (vulnerability.affected || []).filter((entry) =>
    entry.package?.ecosystem?.toLowerCase() === 'npm' && entry.package.name === dependency.packageName,
  )
  let hasVersionEvidence = false
  for (const entry of affectedEntries) {
    const affectedVersions = entry.versions || []
    if (target.version) {
      if (affectedVersions.includes(target.version)) return true
      for (const range of entry.ranges || []) {
        if (range.type !== 'SEMVER') continue
        for (const expression of osvEventsToSemver(range.events)) {
          if (semver.satisfies(target.version, expression)) return true
        }
      }
      if (affectedVersions.length || (entry.ranges || []).some((range) => range.type === 'SEMVER')) hasVersionEvidence = true
      continue
    }

    if (affectedVersions.length) {
      hasVersionEvidence = true
      if (affectedVersions.some((version) => semver.valid(version) && semver.satisfies(version, target.range))) return true
    }
    for (const range of entry.ranges || []) {
      if (range.type !== 'SEMVER') continue
      const expressions = osvEventsToSemver(range.events)
      if (expressions.length) {
        hasVersionEvidence = true
        if (expressions.some((expression) => semver.intersects(target.range, expression))) return true
      }
    }
  }
  return hasVersionEvidence ? false : null
}

function osvEventsToSemver(events = []) {
  const expressions = []
  let start = null
  for (const event of events) {
    if (typeof event.introduced === 'string') start = event.introduced
    if (typeof event.fixed === 'string' && start !== null) {
      expressions.push(`>=${start} <${event.fixed}`)
      start = null
    } else if (typeof event.last_affected === 'string' && start !== null) {
      expressions.push(`>=${start} <=${event.last_affected}`)
      start = null
    } else if (typeof event.limit === 'string' && start !== null) {
      expressions.push(`>=${start} <${event.limit}`)
      start = null
    }
  }
  if (start !== null) expressions.push(`>=${start}`)
  return expressions.filter((expression) => semver.validRange(expression))
}

function normalizeSeverity(vulnerability) {
  const affected = vulnerability.affected || []
  const raw = vulnerability.database_specific?.severity || affected.map((entry) => entry.database_specific?.severity || entry.ecosystem_specific?.severity).find(Boolean)
  if (typeof raw === 'string') {
    const label = raw.toLowerCase()
    if (['critical', 'high', 'medium', 'low'].includes(label)) return { severity: label, details: raw }
  }
  const scores = (vulnerability.severity || []).map((item) => item.score).filter(Boolean)
  const numericScore = [raw, ...scores].map(Number).find(Number.isFinite)
  if (numericScore !== undefined) {
    const severity = numericScore >= 9 ? 'critical' : numericScore >= 7 ? 'high' : numericScore >= 4 ? 'medium' : 'low'
    return { severity, details: scores.join(', ') }
  }
  return { severity: 'unknown', details: scores.join(', ') }
}

function buildFinding(vulnerability, dependency, target) {
  const affectedEntries = (vulnerability.affected || []).filter((entry) =>
    entry.package?.ecosystem?.toLowerCase() === 'npm' && entry.package.name === dependency.packageName,
  )
  const ranges = affectedEntries.flatMap((entry) => entry.ranges || []).filter((range) => range.type === 'SEMVER')
  const affectedVersions = [...new Set(affectedEntries.flatMap((entry) => entry.versions || []))]
  const fixedVersions = [...new Set(ranges.flatMap((range) => (range.events || []).flatMap((event) => event.fixed ? [event.fixed] : [])))].filter((version) => semver.valid(version))
  const { severity, details } = normalizeSeverity(vulnerability)
  return {
    osvId: vulnerability.id,
    aliases: vulnerability.aliases || [],
    packageName: dependency.packageName,
    findingStatus: target.version ? 'confirmed-vulnerable' : 'potentially-affected',
    severity,
    severityDetails: details,
    summary: vulnerability.summary || '',
    description: vulnerability.details || vulnerability.summary || '',
    affectedVersions,
    affectedRanges: ranges.map((range) => ({ type: range.type, events: range.events || [] })),
    fixedVersions,
    matchedVersion: target.version,
    matchedVersions: target.version ? [target.version] : [],
    declaredVersionRange: dependency.declaredVersionRange || null,
    declaredVersionRanges: dependency.declaredVersionRange ? [dependency.declaredVersionRange] : [],
    matchBasis: target.basis,
    publishedAt: vulnerability.published ? new Date(vulnerability.published) : null,
    modifiedAt: vulnerability.modified ? new Date(vulnerability.modified) : null,
  }
}

export async function scanOsVulnerabilities(dependencies) {
  const outputs = new Map()
  const targetsByKey = new Map()
  for (const dependency of dependencies) {
    const target = getTarget(dependency)
    if (target.invalid) {
      outputs.set(dependency._id.toString(), { status: 'insufficient-version', findings: [] })
      continue
    }
    const cacheKey = target.key
    const cached = getCache(vulnerabilityCache, cacheKey)
    if (cached) {
      outputs.set(dependency._id.toString(), { ...cached, target })
      continue
    }
    if (!targetsByKey.has(cacheKey)) targetsByKey.set(cacheKey, { dependency, target, dependencyIds: [] })
    targetsByKey.get(cacheKey).dependencyIds.push(dependency._id.toString())
  }

  const workItems = [...targetsByKey.values()]
  for (let offset = 0; offset < workItems.length; offset += 100) {
    const batch = workItems.slice(offset, offset + 100)
    let responses
    try {
      responses = await queryBatch(batch)
    } catch {
      for (const item of batch) for (const dependencyId of item.dependencyIds) outputs.set(dependencyId, { status: 'failed', findings: [] })
      continue
    }

    const idsByPackage = responses.map((result) => ({ ids: (result.vulns || []).map((vulnerability) => vulnerability.id), paginated: Boolean(result.next_page_token) }))
    const vulnerabilityIds = [...new Set(idsByPackage.flatMap((result) => result.ids))]
    const detailResults = await mapWithConcurrency(vulnerabilityIds, 8, async (id) => {
      try { return { id, vulnerability: await getVulnerabilityDetails(id) } }
      catch { return { id, error: true } }
    })
    const detailsById = new Map(detailResults.map((result) => [result.id, result]))

    for (const [index, item] of batch.entries()) {
      const detailItems = idsByPackage[index].ids.map((id) => detailsById.get(id))
      const hasLookupFailure = idsByPackage[index].paginated || detailItems.some((result) => !result || result.error)
      const findings = []
      let hasUndeterminedAffectedRange = false
      for (const result of detailItems) {
        if (!result?.vulnerability) continue
        const match = vulnerabilityAffectsTarget(result.vulnerability, item.dependency, item.target)
        if (match === true) findings.push(buildFinding(result.vulnerability, item.dependency, item.target))
        else if (match === null) hasUndeterminedAffectedRange = true
      }
      const status = hasLookupFailure || hasUndeterminedAffectedRange ? 'failed' : 'completed'
      const result = { status, findings }
      if (status === 'completed') setCache(vulnerabilityCache, item.target.key, result)
      for (const dependencyId of item.dependencyIds) outputs.set(dependencyId, { ...result, target: item.target })
    }
  }
  return outputs
}
