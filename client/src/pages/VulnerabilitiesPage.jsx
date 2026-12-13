import { useEffect, useState } from 'react'
import { CalendarClock, ChevronLeft, ChevronRight, RefreshCw, ShieldAlert } from 'lucide-react'
import toast from 'react-hot-toast'
import { PageHeader, StatusBadge } from '../components/UI'
import api, { getApiError } from '../services/api'
import './projects.css'

const severityFilters = [
  { label: 'All', value: '' },
  { label: 'Critical', value: 'critical' },
  { label: 'High', value: 'high' },
  { label: 'Medium', value: 'medium' },
  { label: 'Low', value: 'low' },
]
const severityLabels = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low', unknown: 'Severity unavailable' }
const findingLabels = { 'confirmed-vulnerable': 'Confirmed vulnerable', 'potentially-affected': 'Potentially affected' }

function displayList(items, fallback) {
  return items?.length ? items.join(', ') : fallback
}

function formatAffectedRange(item) {
  if (item.affectedVersions?.length) return item.affectedVersions.join(', ')
  if (!item.affectedRanges?.length) return 'Not specified by OSV.dev'
  return item.affectedRanges.map(range => `${range.type}: ${(range.events||[]).map(event => Object.entries(event).map(([name,value])=>`${name} ${value}`).join(' ')).join(' → ')}`).join(' · ')
}

export default function VulnerabilitiesPage() {
  const [vulnerabilities,setVulnerabilities]=useState([])
  const [summary,setSummary]=useState({total:0,critical:0,high:0,medium:0,low:0})
  const [latestScan,setLatestScan]=useState(null)
  const [severity,setSeverity]=useState('')
  const [pagination,setPagination]=useState({page:1,pages:1,total:0})
  const [loading,setLoading]=useState(true)
  const [scanning,setScanning]=useState(false)
  const [error,setError]=useState('')

  async function loadResults(page=pagination.page,selectedSeverity=severity) {
    setLoading(true);setError('')
    try {
      const {data}=await api.get('/vulnerabilities',{params:{page,limit:50,...(selectedSeverity?{severity:selectedSeverity}:{})}})
      setVulnerabilities(data.data);setSummary(data.summary);setLatestScan(data.latestScan);setPagination(data.pagination)
    } catch(requestError){setError(getApiError(requestError))}
    finally{setLoading(false)}
  }

  useEffect(()=>{loadResults(1,severity)},[severity])

  async function runScan(){
    setScanning(true);setError('')
    try {
      const {data}=await api.post('/vulnerabilities/scan')
      const result=data.data
      if(result.scanStatus==='completed')toast.success(`Scan complete. ${result.vulnerabilityCount} unique package advisories found.`)
      else toast.error(`Scan incomplete: ${result.checkedDependencies} checked, ${result.failedDependencies} failed, ${result.insufficientVersionCount} without usable version information.`)
      await loadResults(1,severity)
    } catch(requestError){setError(getApiError(requestError));toast.error(getApiError(requestError))}
    finally{setScanning(false)}
  }

  const statusMessage = latestScan?.scanStatus==='completed'
    ? `Last completed scan: ${new Date(latestScan.scanDate).toLocaleString()} — ${latestScan.resolvedVersionCount||0} exact resolved versions and ${latestScan.declaredRangeCount||0} declared ranges checked. Range-only checks are potential, not proof of installed versions.`
    : latestScan?.scanStatus==='partial'
      ? `Latest scan was partial: ${latestScan.checkedDependencies} checked, ${latestScan.failedDependencies} failed, ${latestScan.insufficientVersionCount} could not be assessed.`
      : latestScan?.scanStatus==='failed'
        ? 'The latest vulnerability scan failed. Existing findings are retained; this is not a clean scan.'
        : latestScan?.scanStatus==='insufficient-version'
          ? 'The latest scan could not check versions. Upload package-lock.json for exact resolved versions, or package.json for potential range matches.'
          : 'No vulnerability scan has been run yet.'

  return <><PageHeader eyebrow="SECURITY CENTER" title="Vulnerabilities" description="OSV.dev advisories associated with your dependency versions." action={<button className="button-primary" onClick={runScan} disabled={scanning}><ShieldAlert size={15}/>{scanning?'Scanning…':'Scan for vulnerabilities'}</button>}/>
    <div className={`osv-scan-status ${latestScan?.scanStatus==='completed'?'complete':'incomplete'}`}><CalendarClock size={15}/><span>{statusMessage}</span>{latestScan&&<StatusBadge status={latestScan.scanStatus}/>}</div>
    <div className="severity-summary">{severityFilters.map(filter=><button key={filter.value||'all'} className={`panel severity-filter ${severity===filter.value?'selected':''}`} onClick={()=>setSeverity(filter.value)}><span className={`severity-label ${filter.value?`${filter.value}-text`:''}`}>{filter.label}</span><b>{filter.value?summary[filter.value]:summary.total}</b></button>)}</div>
    {error&&<div className="project-error project-page-error" role="alert">{error}<button className="button-secondary" onClick={()=>loadResults(1,severity)}><RefreshCw size={14}/> Retry</button></div>}
    <section className="panel table-panel osv-results-panel"><div className="section-title"><div><h2>{severity?`${severity[0].toUpperCase()}${severity.slice(1)} findings`:'Known vulnerability findings'}</h2><span>{pagination.total} unique package advisories</span></div></div>
      {loading?<div className="dependency-loading">Loading vulnerability results…</div>:vulnerabilities.length===0?<div className="dependency-empty"><ShieldAlert size={22}/><h3>{latestScan?.scanStatus==='completed'?'No known vulnerabilities found':'No vulnerability results available'}</h3><p>{latestScan?.scanStatus==='completed'?'OSV.dev returned no matching advisory for the versions checked.':'Run a scan to check dependency versions against OSV.dev.'}</p></div>:<div className="osv-vulnerability-list">{vulnerabilities.map(item=><article className={`osv-vulnerability ${item.findingStatus}`} key={`${item.projectId?._id||item.projectId}-${item.packageName}-${item.osvId}`}>
        <div className={`severity-bar ${item.severity}`}/><div className="osv-vulnerability-main">
          <div className="finding-heading"><StatusBadge status={findingLabels[item.findingStatus]||'Finding status unavailable'}/><StatusBadge status={severityLabels[item.severity]||'Severity unavailable'}/>{item.severityDetails&&<span className="osv-severity-details" title={item.severityDetails}>OSV severity details</span>}</div>
          <h3>{item.packageName}</h3>
          <div className="osv-identifiers"><b>{item.osvId}</b>{item.aliases.filter(alias=>alias!==item.osvId).map(alias=><span key={alias}>{alias}</span>)}</div>
          <p className="osv-description">{item.description||'OSV.dev did not provide a description.'}</p>
          <div className="osv-version-grid"><div><b>Resolved version(s)</b><span>{displayList(item.matchedVersions?.length?item.matchedVersions:item.matchedVersion?[item.matchedVersion]:[], 'Not available')}</span></div><div><b>Declared version range(s)</b><span>{displayList(item.declaredVersionRanges?.length?item.declaredVersionRanges:item.declaredVersionRange?[item.declaredVersionRange]:[], 'Not available')}</span></div><div><b>Affected version range</b><span>{formatAffectedRange(item)}</span></div><div><b>Fixed version(s)</b><span>{displayList(item.fixedVersions, 'Not specified by OSV.dev')}</span></div></div>
          <div className="osv-record-meta"><span>Project <b>{item.projectId?.name||'Project'}</b></span><span>Matched by <b>{item.findingStatus==='confirmed-vulnerable'?'exact resolved version':'declared range overlap (potential)'}</b></span></div>
        </div></article>)}</div>}
      {!loading&&pagination.pages>1&&<div className="dependency-pagination"><span>Page {pagination.page} of {pagination.pages}</span><div><button className="button-secondary" disabled={pagination.page<=1} onClick={()=>loadResults(pagination.page-1)}><ChevronLeft size={14}/>Previous</button><button className="button-secondary" disabled={pagination.page>=pagination.pages} onClick={()=>loadResults(pagination.page+1)}>Next<ChevronRight size={14}/></button></div></div>}
    </section>
  </>
}
