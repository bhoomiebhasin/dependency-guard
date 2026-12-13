import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Boxes, FolderKanban, Plus, RefreshCw, Search, Trash2, Pencil, FolderPlus } from 'lucide-react'
import { PageHeader, Score } from '../components/UI'
import ProjectFormModal from '../components/ProjectFormModal'
import api, { getApiError } from '../services/api'
import './projects.css'

function ProjectCard({ project, onEdit, onDelete }) {
  const initials = project.name.split(/[-_\s]/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  const score = project.healthScore
  return <article className="panel project-card"><div className="project-card-top"><div className="project-title-group"><div className="project-symbol large green">{initials || 'PR'}</div><div><h3>{project.name}</h3><span className="project-repo">{project.repositoryName || 'Repository not linked'}</span></div></div><div className="project-actions"><button className="icon-btn" onClick={()=>onEdit(project)} aria-label={`Edit ${project.name}`} title="Edit"><Pencil size={15}/></button><button className="icon-btn project-delete" onClick={()=>onDelete(project)} aria-label={`Delete ${project.name}`} title="Delete"><Trash2 size={15}/></button></div></div><p className="project-description">{project.description || 'No description provided.'}</p><div className="project-meta"><span><Boxes size={14}/>{project.dependencyCount} dependencies</span><span>{project.lastScanDate?`Scanned ${new Date(project.lastScanDate).toLocaleDateString()}`:'Not scanned yet'}</span></div><div className="project-card-bottom"><span>Health score</span>{score==null?<span className="muted">Not available</span>:<Score value={score}/>}</div>{score!=null&&<div className="health-track"><i style={{width:`${score}%`}}/></div>}<Link to={`/projects/${project._id}`} className="project-card-link">Project details <ArrowUpRight size={14}/></Link></article>
}

export default function ProjectsPage() {
  const [projects,setProjects]=useState([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [modalProject,setModalProject]=useState(undefined)
  const [saving,setSaving]=useState(false)
  const [formError,setFormError]=useState('')
  const [query,setQuery]=useState('')

  const loadProjects=useCallback(async()=>{
    setLoading(true);setError('')
    try { const {data}=await api.get('/projects');setProjects(data.data) }
    catch(requestError){setError(getApiError(requestError))}
    finally{setLoading(false)}
  },[])
  useEffect(()=>{loadProjects()},[loadProjects])

  async function saveProject(payload){
    setSaving(true);setFormError('')
    try {
      if(modalProject) await api.put(`/projects/${modalProject._id}`,payload)
      else await api.post('/projects',payload)
      setModalProject(undefined);await loadProjects()
    } catch(requestError){setFormError(getApiError(requestError))}
    finally{setSaving(false)}
  }

  async function deleteProject(project){
    if(!window.confirm(`Delete “${project.name}”? Its saved dependencies and scan history will also be deleted.`))return
    try {await api.delete(`/projects/${project._id}`);setProjects(current=>current.filter(item=>item._id!==project._id))}
    catch(requestError){setError(getApiError(requestError))}
  }

  const filtered=projects.filter(project=>`${project.name} ${project.description} ${project.repositoryName||''}`.toLowerCase().includes(query.toLowerCase()))
  return <><PageHeader eyebrow="WORKSPACE" title="My Projects" description="Manage repositories and monitor their dependency health." action={<button className="button-primary" onClick={()=>{setFormError('');setModalProject(null)}}><Plus size={15}/> Add project</button>}/><div className="project-list-toolbar"><span className="inline-summary"><b>{projects.length}</b> {projects.length===1?'project':'projects'} in your workspace</span><label className="table-search"><Search size={15}/><input placeholder="Search projects..." value={query} onChange={event=>setQuery(event.target.value)}/></label></div>{error&&<div className="project-error project-page-error" role="alert">{error}<button className="button-secondary" onClick={loadProjects}><RefreshCw size={14}/> Retry</button></div>}{loading?<div className="projects-grid">{[1,2].map(index=><div className="panel project-skeleton" key={index}><div/><div/><div/></div>)}</div>:filtered.length===0?<section className="panel project-empty"><div className="empty-icon"><FolderPlus size={22}/></div><h2>{query?'No matching projects':'Your workspace is ready'}</h2><p>{query?'Try another search term.':'Create your first project to start tracking its dependency health.'}</p>{!query&&<button className="button-primary" onClick={()=>{setFormError('');setModalProject(null)}}><Plus size={15}/> Add your first project</button>}</section>:<div className="projects-grid">{filtered.map(project=><ProjectCard key={project._id} project={project} onEdit={item=>{setFormError('');setModalProject(item)}} onDelete={deleteProject}/>)}</div>}{modalProject!==undefined&&<ProjectFormModal project={modalProject} onClose={()=>setModalProject(undefined)} onSave={saveProject} saving={saving} error={formError}/>}</>
}
