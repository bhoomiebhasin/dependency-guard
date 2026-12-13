import { useEffect, useState } from 'react'
import { AlertCircle, Boxes, ChevronLeft, ChevronRight, Search, ShieldCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { PageHeader, SectionTitle, StatusBadge } from '../components/UI'
import api, { getApiError } from '../services/api'
import './projects.css'

const statusLabels = {
  'up-to-date': 'Up to date',
  'update-available': 'Update available',
  'invalid-version': 'Invalid version',
  'unable-to-retrieve': 'Unable to retrieve',
  unknown: 'Not analyzed',
}

export default function DependenciesPage() {
  const [dependencies,setDependencies]=useState([])
  const [projects,setProjects]=useState([])
  const [pagination,setPagination]=useState({page:1,pages:1,total:0})
  const [search,setSearch]=useState('')
  const [status,setStatus]=useState('')
  const [dependencyType,setDependencyType]=useState('')
  const [projectId,setProjectId]=useState('')
  const [loading,setLoading]=useState(true)
  const [analyzing,setAnalyzing]=useState(false)
  const [error,setError]=useState('')
  const [reloadKey,setReloadKey]=useState(0)

  useEffect(()=>{api.get('/projects',{params:{limit:100}}).then(({data})=>setProjects(data.data)).catch(()=>setProjects([]))},[])

  useEffect(()=>{
    const controller=new AbortController()
    setLoading(true);setError('')
    api.get('/dependencies',{params:{page:pagination.page,limit:50,search,status,dependencyType,projectId},signal:controller.signal})
      .then(({data})=>{setDependencies(data.data);setPagination(data.pagination)})
      .catch(requestError=>{if(requestError.code!=='ERR_CANCELED')setError(getApiError(requestError))})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return ()=>controller.abort()
  },[pagination.page,search,status,dependencyType,projectId,reloadKey])

  function updateFilter(setter,value){setter(value);setPagination(current=>({...current,page:1}))}

  async function analyze(){
    setAnalyzing(true);setError('')
    try {const {data}=await api.post('/dependencies/analyze');const counts=data.data.summary;toast.success(`Analyzed ${data.data.analyzed} dependencies: ${counts['update-available']||0} updates available.`);setPagination(current=>({...current,page:1}));setReloadKey(current=>current+1)}
    catch(requestError){setError(getApiError(requestError));toast.error(getApiError(requestError))}
    finally{setAnalyzing(false)}
  }

  return <><PageHeader eyebrow="INVENTORY" title="Dependencies" description="Compare published npm versions against installed versions or declared ranges." action={<button className="button-primary" onClick={analyze} disabled={analyzing}><ShieldCheck size={15}/>{analyzing?'Analyzing…':'Analyze versions'}</button>}/>
    <section className="panel table-panel dependency-page-panel"><div className="dependency-page-toolbar"><SectionTitle title="All dependencies" detail={`${pagination.total} packages in your projects`}/><div className="dependency-filters"><label className="table-search"><Search size={15}/><input placeholder="Search packages..." value={search} onChange={event=>updateFilter(setSearch,event.target.value)}/></label><select aria-label="Filter by status" value={status} onChange={event=>updateFilter(setStatus,event.target.value)}><option value="">All statuses</option><option value="up-to-date">Up to date</option><option value="update-available">Update available</option><option value="invalid-version">Invalid version</option><option value="unable-to-retrieve">Unable to retrieve</option><option value="unknown">Not analyzed</option></select><select aria-label="Filter by dependency type" value={dependencyType} onChange={event=>updateFilter(setDependencyType,event.target.value)}><option value="">All types</option><option value="production">Production</option><option value="development">Development</option></select><select aria-label="Filter by project" value={projectId} onChange={event=>updateFilter(setProjectId,event.target.value)}><option value="">All projects</option>{projects.map(project=><option key={project._id} value={project._id}>{project.name}</option>)}</select></div></div>
      <p className="comparison-note"><AlertCircle size={14}/> A declared range (such as <code>^18.2.0</code>) is not an installed version. If no exact installed version is available, status indicates whether the npm <code>latest</code> release fits the declared range; latest compatible and latest published can differ.</p>
      {error&&<div className="project-error project-page-error" role="alert">{error}<button className="button-secondary" onClick={()=>setPagination(current=>({...current}))}>Retry</button></div>}
      {loading?<div className="dependency-loading">Loading dependencies…</div>:dependencies.length===0?<div className="dependency-empty"><Boxes size={22}/><h3>{pagination.total===0?'No dependencies yet':'No matching dependencies'}</h3><p>{pagination.total===0?'Add a project and upload its package.json to see package version analysis.':'Try changing the search or filters.'}</p></div>:<div className="table-scroll"><table><thead><tr><th>PACKAGE</th><th>DECLARED / INSTALLED</th><th>LATEST PUBLISHED</th><th>DEPENDENCY TYPE</th><th>PROJECT</th><th>STATUS</th></tr></thead><tbody>{dependencies.map(item=><tr key={item._id}><td><b className="package-name">{item.packageName}</b></td><td><span className="mono">{item.installedVersion||item.declaredVersionRange||'—'}</span><small className="version-label">{item.installedVersion?'Installed':'Declared range'}</small></td><td><span className="mono">{item.latestVersion||'—'}</span>{item.latestCompatibleVersion&&<small className="version-label" title="Highest published version matching the declared range">Compatible: {item.latestCompatibleVersion}</small>}</td><td><span className={`dependency-type ${item.dependencyType}`}>{item.dependencyType}</span></td><td><span className="project-link">{item.projectName}</span></td><td><StatusBadge status={statusLabels[item.status]||item.status}/></td></tr>)}</tbody></table></div>}
      {!loading&&pagination.pages>1&&<div className="dependency-pagination"><span>Page {pagination.page} of {pagination.pages}</span><div><button className="button-secondary" disabled={pagination.page<=1} onClick={()=>setPagination(current=>({...current,page:current.page-1}))}><ChevronLeft size={14}/>Previous</button><button className="button-secondary" disabled={pagination.page>=pagination.pages} onClick={()=>setPagination(current=>({...current,page:current.page+1}))}>Next<ChevronRight size={14}/></button></div></div>}
    </section>
  </>
}
