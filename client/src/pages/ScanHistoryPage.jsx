import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Activity, ArrowUpRight, ChevronLeft, ChevronRight, Clock3, RefreshCw } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageHeader, StatusBadge } from '../components/UI'
import api, { getApiError } from '../services/api'
import './projects.css'
import './dashboard.css'

const formatDelta = (value, suffix='') => value == null ? '—' : `${value > 0 ? '+' : ''}${value}${suffix}`
const formatStatus = (value) => value ? `${value[0].toUpperCase()}${value.slice(1)}` : 'Not run'

export default function ScanHistoryPage() {
  const [searchParams,setSearchParams]=useSearchParams()
  const [projectId,setProjectId]=useState(searchParams.get('projectId')||'')
  const [scanType,setScanType]=useState('')
  const [projects,setProjects]=useState([])
  const [records,setRecords]=useState([])
  const [latestScan,setLatestScan]=useState(null)
  const [comparison,setComparison]=useState(null)
  const [pagination,setPagination]=useState({page:1,pages:1,total:0})
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')

  useEffect(()=>{api.get('/projects',{params:{limit:100}}).then(({data})=>setProjects(data.data)).catch(()=>setProjects([]))},[])

  const loadHistory=useCallback(async(page=1)=>{
    setLoading(true);setError('')
    try {
      const params={page,limit:25,...(scanType?{scanType}:{})}
      const endpoint=projectId?`/projects/${projectId}/scans`:'/scans'
      if(!projectId&&searchParams.get('projectId'))params.projectId=searchParams.get('projectId')
      const {data}=await api.get(endpoint,{params})
      setRecords(data.data);setLatestScan(data.latestScan);setComparison(data.comparison);setPagination(data.pagination)
    } catch(requestError){setError(getApiError(requestError))}
    finally{setLoading(false)}
  },[projectId,scanType,searchParams])

  useEffect(()=>{loadHistory(1)},[loadHistory])

  function updateProject(value){
    setProjectId(value)
    if(value)setSearchParams({projectId:value})
    else setSearchParams({})
  }

  const chartData=[...records].reverse().filter(record=>typeof record.healthScore==='number').map(record=>({
    date:new Date(record.scanDate).toLocaleDateString(),
    score:record.healthScore,
    type:record.scanType==='dependency-analysis'?'Versions':'Vulnerabilities',
  }))

  return <><PageHeader eyebrow="ACTIVITY" title="Scan History" description="Review analysis runs, compare results, and track health over time." action={<button className="button-secondary" onClick={()=>loadHistory(pagination.page)}><RefreshCw size={14}/> Refresh history</button>}/>
    <div className="scan-history-filters"><label>Project<select value={projectId} onChange={event=>updateProject(event.target.value)}><option value="">All projects</option>{projects.map(project=><option key={project._id} value={project._id}>{project.name}</option>)}</select></label><label>Analysis type<select value={scanType} onChange={event=>setScanType(event.target.value)}><option value="">All analysis types</option><option value="dependency-analysis">Dependency version analysis</option><option value="vulnerability-analysis">Vulnerability analysis</option></select></label></div>
    {error&&<div className="project-error project-page-error" role="alert">{error}<button className="button-secondary" onClick={()=>loadHistory(1)}>Retry</button></div>}
    {loading?<div className="panel project-detail-loading">Loading scan history…</div>:<>
      {latestScan&&<div className="scan-latest-grid"><article className="panel scan-latest-card"><span className="eyebrow">LATEST SCAN</span><strong>{latestScan.projectId?.name||projects.find(project=>project._id===latestScan.projectId)?.name||(projectId?'Project scan':'Workspace scan')}</strong><span>{new Date(latestScan.scanDate).toLocaleString()}</span><StatusBadge status={formatStatus(latestScan.scanStatus)}/></article><article className="panel scan-latest-card"><span className="eyebrow">LATEST RESULTS</span><strong>{latestScan.totalDependencies} dependencies</strong><span>{latestScan.outdatedCount} outdated · {latestScan.vulnerabilityCount} unique advisories</span><span>{latestScan.healthScore==null?'Health score unavailable':`Health score ${latestScan.healthScore}/100`}</span><small>Version analysis: {formatStatus(latestScan.versionAnalysisStatus)}; vulnerability analysis: {formatStatus(latestScan.vulnerabilityScanStatus)}.</small></article></div>}
      {comparison&&<section className="panel scan-comparison"><div><span className="eyebrow">LATEST VS PREVIOUS ({comparison.currentScanDate?new Date(comparison.currentScanDate).toLocaleDateString():''})</span><h2>Scan comparison</h2><p>Comparing with {new Date(comparison.previousScanDate).toLocaleDateString()} ({latestScan?.scanType==='dependency-analysis'?'version analysis':'vulnerability analysis'}).</p></div><div className="comparison-metrics"><div><span>Health score</span><b>{formatDelta(comparison.healthScoreChange,' pts')}</b></div><div><span>Outdated dependencies</span><b>{formatDelta(comparison.outdatedChange)}</b></div><div><span>Vulnerability findings</span><b>{formatDelta(comparison.vulnerabilityChange)}</b></div></div></section>}
      {projectId&&<section className="panel history-chart-panel"><div className="section-title"><div><h2>Historical health score</h2><span>Only complete scans with a calculable score are charted.</span></div></div>{chartData.length<1?<div className="analytics-chart-empty">No complete health scores are available for this project yet.</div>:<div className="history-line-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData} margin={{top:12,right:14,left:-18,bottom:0}}><CartesianGrid stroke="#252d32" vertical={false}/><XAxis dataKey="date" tick={{fill:'#97a2a9',fontSize:10}} axisLine={false} tickLine={false}/><YAxis domain={[0,100]} tick={{fill:'#76828a',fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'#171c21',border:'1px solid #2b333b',borderRadius:8,color:'#edf2f5'}}/><Line type="monotone" dataKey="score" name="Health score" stroke="#34d399" strokeWidth={2.5} dot={{r:3,fill:'#34d399'}} activeDot={{r:5}}/></LineChart></ResponsiveContainer></div>}</section>}
      <section className="panel table-panel scan-history-table"><div className="section-title"><div><h2>Analysis records</h2><span>{pagination.total} recorded scans</span></div></div>{records.length===0?<div className="dependency-empty"><Clock3 size={22}/><h3>No scan history yet</h3><p>Run dependency analysis or a vulnerability scan to create a history record.</p></div>:<div className="table-scroll"><table><thead><tr><th>PROJECT</th><th>SCAN DATE</th><th>TYPE</th><th>DEPENDENCIES</th><th>OUTDATED</th><th>VULNERABILITIES</th><th>HEALTH</th><th>VERSION STATUS</th><th>VULNERABILITY STATUS</th><th>OVERALL STATUS</th></tr></thead><tbody>{records.map(record=><tr key={record._id}><td><b className="package-name">{record.projectId?.name||'Project'}</b></td><td className="muted">{new Date(record.scanDate).toLocaleString()}</td><td><span className="muted">{record.scanType==='dependency-analysis'?'Version analysis':record.scanType==='vulnerability-analysis'?'Vulnerability analysis':'Analysis'}</span></td><td>{record.totalDependencies}</td><td>{record.outdatedCount}</td><td>{record.vulnerabilityCount}</td><td>{record.healthScore==null?'—':`${record.healthScore}/100`}</td><td><StatusBadge status={formatStatus(record.versionAnalysisStatus)}/></td><td><StatusBadge status={formatStatus(record.vulnerabilityScanStatus)}/></td><td><StatusBadge status={formatStatus(record.scanStatus)}/></td></tr>)}</tbody></table></div>}{!loading&&pagination.pages>1&&<div className="dependency-pagination"><span>Page {pagination.page} of {pagination.pages}</span><div><button className="button-secondary" disabled={pagination.page<=1} onClick={()=>loadHistory(pagination.page-1)}><ChevronLeft size={14}/>Previous</button><button className="button-secondary" disabled={pagination.page>=pagination.pages} onClick={()=>loadHistory(pagination.page+1)}>Next<ChevronRight size={14}/></button></div></div>}</section>
    </>}
  </>
}
