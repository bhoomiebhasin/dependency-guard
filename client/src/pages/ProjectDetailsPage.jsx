import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Boxes, CalendarDays, FolderKanban, RefreshCw } from 'lucide-react'
import { PageHeader, Score } from '../components/UI'
import api, { getApiError } from '../services/api'

export default function ProjectDetailsPage(){
  const {id}=useParams();const [project,setProject]=useState(null);const [loading,setLoading]=useState(true);const [error,setError]=useState('')
  useEffect(()=>{let active=true;setLoading(true);api.get(`/projects/${id}`).then(({data})=>{if(active)setProject(data.data)}).catch(err=>{if(active)setError(getApiError(err))}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[id])
  if(loading)return <div className="panel project-detail-loading">Loading project…</div>
  if(error)return <section className="panel project-empty"><div className="empty-icon"><FolderKanban size={22}/></div><h2>Unable to load project</h2><p>{error}</p><Link className="button-secondary" to="/projects"><ArrowLeft size={14}/> Back to projects</Link></section>
  return <><Link className="back-link" to="/projects"><ArrowLeft size={15}/> All projects</Link><PageHeader eyebrow="PROJECT DETAILS" title={project.name} description={project.description||'No description provided.'} action={<Link to="/projects" className="button-secondary">Manage projects</Link>}/><div className="project-detail-grid"><article className="panel project-detail-stat"><Boxes size={18}/><span>Dependencies</span><strong>{project.dependencyCount}</strong></article><article className="panel project-detail-stat"><RefreshCw size={18}/><span>Health score</span><strong>{project.healthScore==null?'—':<Score value={project.healthScore}/>}</strong></article><article className="panel project-detail-stat"><CalendarDays size={18}/><span>Last scan</span><strong className="detail-date">{project.lastScanDate?new Date(project.lastScanDate).toLocaleString():'Not scanned'}</strong></article></div><section className="panel project-information"><h2>Project information</h2><dl><div><dt>Project name</dt><dd>{project.name}</dd></div><div><dt>Description</dt><dd>{project.description||'—'}</dd></div><div><dt>Repository</dt><dd>{project.repositoryName||'Not linked'}</dd></div><div><dt>Created</dt><dd>{new Date(project.createdAt).toLocaleString()}</dd></div><div><dt>Last updated</dt><dd>{new Date(project.updatedAt).toLocaleString()}</dd></div></dl></section></>
}
