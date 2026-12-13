import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, AlertTriangle, ArrowUpRight, Boxes, CircleCheck, FolderKanban, RefreshCw, ShieldAlert } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageHeader, StatCard, StatusBadge } from '../components/UI'
import api, { getApiError } from '../services/api'
import './dashboard.css'

const statusColors = {
  'up-to-date': '#34d399',
  'update-available': '#fbbf24',
  vulnerable: '#fb7185',
  'potentially-affected': '#d8a940',
  'invalid-version': '#a78bfa',
  'unable-to-retrieve': '#f97373',
  unknown: '#65717a',
}

const severityColors = { critical: '#fb7185', high: '#f97373', medium: '#fbbf24', low: '#34d399', unknown: '#76828a' }

export default function Dashboard() {
  const [analytics,setAnalytics]=useState(null)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [scanning,setScanning]=useState(false)

  const loadAnalytics=useCallback(async()=>{
    setError('')
    try {
      const {data}=await api.get('/analytics/dashboard')
      setAnalytics(data.data)
    } catch(requestError){setError(getApiError(requestError))}
    finally{setLoading(false)}
  },[])

  useEffect(()=>{
    loadAnalytics()
    const refreshOnFocus=()=>loadAnalytics()
    window.addEventListener('focus',refreshOnFocus)
    return ()=>window.removeEventListener('focus',refreshOnFocus)
  },[loadAnalytics])

  async function refreshScans(){
    setScanning(true);setError('')
    try {
      const [versionResult,vulnerabilityResult]=await Promise.all([
        api.post('/dependencies/analyze'),
        api.post('/vulnerabilities/scan'),
      ])
      const scanStatus=vulnerabilityResult.data.data.scanStatus
      if(scanStatus==='completed')await loadAnalytics()
      else {
        await loadAnalytics()
        setError(`Vulnerability scan incomplete (${scanStatus}). Dashboard counts are saved, but the health score stays unavailable until required scans complete.`)
      }
      if(versionResult.data.data.analyzed===0&&vulnerabilityResult.data.data.totalDependencies===0){
        setError('Add a project and upload its package.json or package-lock.json before running scans.')
      }
    } catch(requestError){setError(getApiError(requestError));await loadAnalytics()}
    finally{setScanning(false)}
  }

  const data=analytics
  const dependencyStatusData=data?Object.entries(data.dependencyStatusDistribution).map(([name,value])=>({name,value,color:statusColors[name]||statusColors.unknown})).filter(item=>item.value>0):[]
  const severityData=data?Object.entries(data.severityDistribution).map(([name,value])=>({name:name==='unknown'?'Severity unavailable':name[0].toUpperCase()+name.slice(1),value,color:severityColors[name]})).filter(item=>item.value>0):[]

  if(loading)return <div className="dashboard-loading"><div/><div/><div/><p>Loading workspace analytics…</p></div>

  return <>
    <PageHeader eyebrow="OVERVIEW" title="Dependency health" description="Live project, dependency, and OSV vulnerability analytics." action={<button className="button-primary" onClick={refreshScans} disabled={scanning}><RefreshCw size={15}/>{scanning?'Scanning…':'Refresh scans'}</button>}/>
    {error&&<div className="project-error dashboard-error" role="alert">{error}<button className="button-secondary" onClick={loadAnalytics}>Retry</button></div>}
    {!data?<section className="panel project-empty"><div className="empty-icon"><Activity size={22}/></div><h2>Analytics unavailable</h2><p>Could not load live workspace data.</p><button className="button-secondary" onClick={loadAnalytics}>Retry</button></section>:<>
      <div className="stats-grid">
        <StatCard label="Total projects" value={data.totalProjects} change="Your workspace" caption="MongoDB projects" icon={FolderKanban}/>
        <StatCard label="Total dependencies" value={data.totalDependencies} change="Resolved + declared" caption="Across owned projects" icon={Boxes} tone="blue"/>
        <StatCard label="Outdated dependencies" value={data.outdatedDependencies} change="Update available" caption="Unique dependency entries" icon={RefreshCw} tone="amber"/>
        <StatCard label="Vulnerable dependencies" value={data.vulnerableDependencies} change={`${data.uniqueAdvisories} unique advisories`} caption="Confirmed and potential" icon={ShieldAlert} tone="red"/>
      </div>

      <div className="health-score-panel panel">
        <div><div className="eyebrow">APPLICATION-DEFINED INDICATOR</div><h2>Overall health score</h2><p>This is a DependencyGuard indicator, not an industry-standard security score.</p></div>
        <div className={`health-score-value ${data.healthScoreStatus}`}>{data.healthScore===null?'—':`${data.healthScore}`}<small>{data.healthScore===null?'Score unavailable':'/ 100'}</small></div>
      </div>
      <div className="health-formula panel"><b>Scoring formula</b><code>{data.healthFormula}</code><span>C/H/M/L = unique confirmed advisory counts by severity; P prefix = potential range-overlap advisories at half severity weight; O = outdated dependency entries. This is a DependencyGuard-defined indicator, not an industry-standard score.</span>{data.healthScoreReasons.length>0&&<strong>Incomplete: {data.healthScoreReasons.join(' ')}</strong>}{data.healthScoreCaveats?.map(caveat=><span className="health-caveat" key={caveat}>{caveat}</span>)}</div>

      <div className="dashboard-grid analytics-charts">
        <section className="panel analytics-chart-panel"><div className="section-title"><div><h2>Vulnerability severity</h2><span>Unique package/advisory findings</span></div><Link className="text-link" to="/vulnerabilities">View findings <ArrowUpRight size={14}/></Link></div>{severityData.length===0?<div className="analytics-chart-empty">{data.latestVulnerabilityScan?.scanStatus==='completed'?'No known vulnerability findings in the completed scan.':'No completed vulnerability results yet.'}</div>:<div className="analytics-bar-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={severityData} margin={{top:12,right:12,left:-18,bottom:0}}><CartesianGrid stroke="#252d32" vertical={false}/><XAxis dataKey="name" tick={{fill:'#97a2a9',fontSize:10}} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={{fill:'#76828a',fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'#171c21',border:'1px solid #2b333b',borderRadius:8,color:'#edf2f5'}}/><Bar dataKey="value" name="Unique findings" radius={[4,4,0,0]}>{severityData.map(item=><Cell key={item.name} fill={item.color}/>)}</Bar></BarChart></ResponsiveContainer></div>}</section>
        <section className="panel analytics-chart-panel"><div className="section-title"><div><h2>Dependency status</h2><span>{data.totalDependencies} dependency entries</span></div><Link className="text-link" to="/dependencies">Browse <ArrowUpRight size={14}/></Link></div>{dependencyStatusData.length===0?<div className="analytics-chart-empty">Upload a package manifest to populate this chart.</div>:<div className="status-chart-wrap"><div className="status-donut"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={dependencyStatusData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={75} paddingAngle={3} stroke="none">{dependencyStatusData.map(item=><Cell key={item.name} fill={item.color}/>)}</Pie><Tooltip contentStyle={{background:'#171c21',border:'1px solid #2b333b',borderRadius:8}}/></PieChart></ResponsiveContainer><div className="status-donut-center"><b>{data.totalDependencies}</b><span>entries</span></div></div><div className="status-legend">{dependencyStatusData.map(item=><div key={item.name}><span><i style={{background:item.color}}/>{item.name.replaceAll('-',' ')}</span><b>{item.value}</b></div>)}</div></div>}</section>
      </div>

      <div className="dashboard-grid lower-grid analytics-bottom-grid">
        <section className="panel table-panel"><div className="section-title"><div><h2>Recent scans</h2><span>Recent OSV vulnerability scans</span></div><Link className="text-link" to="/vulnerabilities">Security center <ArrowUpRight size={14}/></Link></div>{data.recentScans.length===0?<div className="analytics-chart-empty">No project scans recorded yet.</div>:<div className="analytics-list">{data.recentScans.map(scan=><div className="analytics-row" key={scan._id}><div className="analytics-row-icon"><Activity size={15}/></div><div className="analytics-row-copy"><b>{scan.name}</b><span>{scan.lastScanDate?new Date(scan.lastScanDate).toLocaleString():'Scan time unavailable'}</span></div><StatusBadge status={scan.scanStatus==='completed'?'Completed':'Incomplete'}/><span className="analytics-row-count">{scan.dependencyCount} deps</span></div>)}</div>}</section>
        <section className="panel table-panel"><div className="section-title"><div><h2>Projects requiring attention</h2><span>Based on current data and scan coverage</span></div><Link className="text-link" to="/projects">All projects <ArrowUpRight size={14}/></Link></div>{data.projectsRequiringAttention.length===0?<div className="analytics-chart-empty"><CircleCheck size={16}/> No project attention flags from current complete data.</div>:<div className="analytics-list">{data.projectsRequiringAttention.map(project=><Link className="attention-row" key={project._id} to={`/projects/${project._id}`}><span className="attention-icon"><AlertTriangle size={15}/></span><span className="analytics-row-copy"><b>{project.name}</b><span>{project.attentionReasons.join(' · ')}</span></span><ArrowUpRight size={14}/></Link>)}</div>}</section>
      </div>
      <div className="dashboard-foot"><Activity size={14}/> Vulnerability counts are unique by project, package, and OSV advisory <span>·</span> Updated from MongoDB</div>
    </>}
  </>
}
