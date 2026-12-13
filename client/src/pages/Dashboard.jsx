import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowUpRight, Boxes, ChevronRight, FolderKanban, RefreshCw, ShieldAlert } from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { PageHeader, StatCard, SectionTitle, StatusBadge, Score } from '../components/UI'
import { projects } from '../data/mockData'
import api from '../services/api'

const health = [{day:'Mon',score:86},{day:'Tue',score:90},{day:'Wed',score:87},{day:'Thu',score:93},{day:'Fri',score:91},{day:'Sat',score:96},{day:'Sun',score:94}]
const distribution = [{name:'Up to date',value:82,color:'#34d399'},{name:'Outdated',value:14,color:'#fbbf24'},{name:'Vulnerable',value:4,color:'#fb7185'}]

export default function Dashboard() {
  const [projectCount,setProjectCount]=useState(null)
  const [vulnerabilityCount,setVulnerabilityCount]=useState(null)
  const [vulnerabilityScanStatus,setVulnerabilityScanStatus]=useState(null)
  const [securityIssues,setSecurityIssues]=useState([])

  useEffect(()=>{
    api.get('/projects?limit=1').then(({data})=>setProjectCount(data.pagination.total)).catch(()=>setProjectCount(null))
    api.get('/vulnerabilities?limit=3').then(({data})=>{setVulnerabilityCount(data.summary.total);setVulnerabilityScanStatus(data.latestScan?.scanStatus||'not-run');setSecurityIssues(data.data)}).catch(()=>{setVulnerabilityCount(null);setSecurityIssues([])})
  },[])

  return <>
    <PageHeader eyebrow="OVERVIEW" title="Good morning, Jordan" description="Here's the latest security posture across your projects." action={<button className="button-primary"><RefreshCw size={15}/> Scan all projects</button>}/>
    <div className="stats-grid">
      <StatCard label="Total projects" value={projectCount===null?'—':projectCount} change="Your workspace" caption="MongoDB projects" icon={FolderKanban}/>
      <StatCard label="Total dependencies" value="121" change="↑ 8.2%" caption="vs. last month" icon={Boxes} tone="blue"/>
      <StatCard label="Outdated packages" value="17" change="Needs attention" caption="across 3 projects" icon={RefreshCw} tone="amber"/>
      <StatCard label="Known vulnerabilities" value={vulnerabilityCount===null?'—':vulnerabilityCount} change={vulnerabilityScanStatus==='completed'?'OSV.dev findings':'Scan not complete'} caption={vulnerabilityScanStatus==='not-run'?'No scan run yet':'Stored scan results'} icon={ShieldAlert} tone="red"/>
    </div>
    <div className="dashboard-grid">
      <section className="panel chart-panel"><SectionTitle title="Dependency health" detail="Health score over the last 7 days" action={<button className="select-button">Last 7 days <ChevronRight size={14}/></button>}/><div className="chart-score"><strong>94<span>/100</span></strong><span className="trend-chip">↑ 4.8% <small>vs last week</small></span></div><div className="area-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={health} margin={{top:12,right:8,left:-28,bottom:0}}><defs><linearGradient id="healthFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#34d399" stopOpacity={0.22}/><stop offset="95%" stopColor="#34d399" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#242a30" vertical={false}/><XAxis dataKey="day" tick={{fill:'#7b8490',fontSize:11}} axisLine={false} tickLine={false}/><YAxis domain={[70,100]} tick={{fill:'#7b8490',fontSize:11}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'#171c21',border:'1px solid #2b333b',borderRadius:8,color:'#edf2f5'}}/><Area type="monotone" dataKey="score" stroke="#34d399" strokeWidth={2.5} fill="url(#healthFill)"/></AreaChart></ResponsiveContainer></div></section>
      <section className="panel distribution-panel"><SectionTitle title="Dependency status" detail="121 dependencies analyzed"/><div className="donut-wrap"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={distribution} dataKey="value" innerRadius={61} outerRadius={79} paddingAngle={4} stroke="none">{distribution.map(item=><Cell key={item.name} fill={item.color}/>)}</Pie><Tooltip contentStyle={{background:'#171c21',border:'1px solid #2b333b',borderRadius:8}}/></PieChart></ResponsiveContainer><div className="donut-center"><b>121</b><span>packages</span></div></div><div className="legend">{distribution.map(item=><div key={item.name}><span><i style={{background:item.color}}/>{item.name}</span><strong>{item.value}%</strong></div>)}</div></section>
    </div>
    <div className="dashboard-grid lower-grid">
      <section className="panel table-panel"><SectionTitle title="Recent scans" detail="Latest analysis across your projects" action={<Link className="text-link" to="/scans">View history <ArrowUpRight size={14}/></Link>}/><div className="scan-list">{projects.slice(0,3).map((project,index)=><div className="scan-row" key={project.name}><div className={`project-symbol ${project.color}`}>{project.initials}</div><div className="scan-name"><b>{project.name}</b><span>{['2 min ago','1 hour ago','Yesterday'][index]}</span></div><div className="scan-health"><Score value={project.score}/></div><StatusBadge status={index===1?'1 issue':'Healthy'}/><ChevronRight size={16} className="row-chevron"/></div>)}</div></section>
      <section className="panel issues-panel"><SectionTitle title="Security issues" detail="Latest OSV.dev findings" action={<Link className="text-link" to="/vulnerabilities">View all <ArrowUpRight size={14}/></Link>}/>{securityIssues.length?securityIssues.map(issue=><div className="issue-item" key={issue._id}><div className={`severity-mark ${issue.severity}`}/><div className="issue-copy"><b>{issue.packageName}<span> · {issue.osvId}</span></b><small>{issue.summary||'Description not provided by OSV.dev.'}</small></div><StatusBadge status={issue.severity}/></div>):<div className="dashboard-empty-issues"><Activity size={16}/><span>{vulnerabilityCount===null?'Vulnerability results unavailable':vulnerabilityScanStatus==='not-run'?'No vulnerability scan run yet':vulnerabilityScanStatus==='completed'&&vulnerabilityCount===0?'No known vulnerabilities in the completed scan':'Scan incomplete; results are not a clean bill of health'}</span></div>}</section>
    </div>
    <div className="dashboard-foot"><Activity size={14}/> Vulnerability findings are sourced from OSV.dev <span>·</span> See scan status in Security Center</div>
  </>
}
