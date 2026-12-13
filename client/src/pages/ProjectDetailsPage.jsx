import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Boxes, CalendarDays, FileUp, FolderKanban, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import { PageHeader, Score } from '../components/UI'
import api, { getApiError } from '../services/api'
import './projects.css'

export default function ProjectDetailsPage() {
  const { id } = useParams()
  const fileInput = useRef(null)
  const lockFileInput = useRef(null)
  const [project, setProject] = useState(null)
  const [dependencies, setDependencies] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const loadProject = useCallback(async () => {
    setError('')
    try {
      const [projectResponse, dependencyResponse] = await Promise.all([
        api.get(`/projects/${id}`),
        api.get(`/dependencies/project/${id}`),
      ])
      setProject(projectResponse.data.data)
      setDependencies(dependencyResponse.data.data)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { setLoading(true); loadProject() }, [loadProject])

  async function uploadManifest(event, kind) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const expectedName = kind === 'lock' ? 'package-lock.json' : 'package.json'
    if (file.name.toLowerCase() !== expectedName) {
      toast.error(`Choose a file named ${expectedName}.`)
      return
    }
    const formData = new FormData()
    formData.append('file', file)
    setUploading(true)
    try {
      const endpoint = kind === 'lock' ? `/dependencies/upload-lock/${id}` : `/dependencies/upload/${id}`
      const { data } = await api.post(endpoint, formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      setDependencies(data.data.dependencies)
      const source = kind === 'lock' ? 'resolved dependencies' : 'declared dependencies'
      const unresolved = data.data.unresolvedCount ? `; ${data.data.unresolvedCount} entries had no resolved version` : ''
      toast.success(`Imported ${data.data.totalDependencies} ${source} (${data.data.productionCount} production, ${data.data.developmentCount} development${unresolved}).`)
      await loadProject()
    } catch (requestError) {
      toast.error(getApiError(requestError))
    } finally {
      setUploading(false)
    }
  }

  if (loading) return <div className="panel project-detail-loading">Loading project...</div>
  if (error) return <section className="panel project-empty"><div className="empty-icon"><FolderKanban size={22}/></div><h2>Unable to load project</h2><p>{error}</p><button className="button-secondary" onClick={()=>{setLoading(true);loadProject()}}><RefreshCw size={14}/> Retry</button><Link className="back-link" to="/projects"><ArrowLeft size={14}/> Back to projects</Link></section>

  const productionCount = dependencies.filter(item => item.dependencyType === 'production').length
  const developmentCount = dependencies.filter(item => item.dependencyType === 'development').length

  return <>
    <Link className="back-link" to="/projects"><ArrowLeft size={15}/> All projects</Link>
    <PageHeader eyebrow="PROJECT DETAILS" title={project.name} description={project.description || 'No description provided.'} action={<div className="manifest-upload-actions"><Link className="button-secondary" to={`/scans?projectId=${id}`}>Scan history</Link><input ref={fileInput} className="visually-hidden" type="file" accept="application/json,.json" onChange={event=>uploadManifest(event,'manifest')}/><input ref={lockFileInput} className="visually-hidden" type="file" accept="application/json,.json" onChange={event=>uploadManifest(event,'lock')}/><button className="button-secondary" disabled={uploading} onClick={()=>lockFileInput.current?.click()}><FileUp size={15}/>{uploading?'Uploading…':'Upload package-lock.json'}</button><button className="button-primary" disabled={uploading} onClick={()=>fileInput.current?.click()}><FileUp size={15}/>{uploading?'Uploading…':'Upload package.json'}</button></div>}/>
    <div className="project-detail-grid"><article className="panel project-detail-stat"><Boxes size={18}/><span>Dependencies</span><strong>{dependencies.length}</strong></article><article className="panel project-detail-stat"><RefreshCw size={18}/><span>Health score</span><strong>{project.healthScore==null?'—':<Score value={project.healthScore}/>}</strong></article><article className="panel project-detail-stat"><CalendarDays size={18}/><span>Last scan</span><strong className="detail-date">{project.lastScanDate?new Date(project.lastScanDate).toLocaleString():'Not scanned'}</strong></article></div>
    <div className="dependency-summary"><span>{productionCount} production</span><span>{developmentCount} development</span><span>{dependencies.some(item=>item.installedVersion)?'Resolved versions from package-lock.json':'Declared ranges from package.json'}</span></div>
    <section className="panel table-panel project-dependencies"><div className="section-title"><div><h2>Dependencies</h2><span>Installed versions are not inferred from the declared range.</span></div></div>
      {dependencies.length===0?<div className="dependency-empty"><Boxes size={20}/><p>No dependencies uploaded yet. Upload this project's package.json or package-lock.json to get started.</p></div>:<div className="table-scroll"><table><thead><tr><th>PACKAGE</th><th>DECLARED RANGE</th><th>RESOLVED VERSION</th><th>TYPE</th></tr></thead><tbody>{dependencies.map(item=><tr key={`${item.packageName}-${item.installedVersion||'range'}-${item.dependencyType}`}><td><b className="package-name">{item.packageName}</b>{item.lockfilePath&&<small className="version-label">{item.lockfilePath}</small>}</td><td className="mono">{item.declaredVersionRange || '—'}</td><td className="mono">{item.installedVersion||'Not resolved'}</td><td><span className={`dependency-type ${item.dependencyType}`}>{item.dependencyType}</span></td></tr>)}</tbody></table></div>}
    </section>
    <section className="panel project-information"><h2>Project information</h2><dl><div><dt>Project name</dt><dd>{project.name}</dd></div><div><dt>Description</dt><dd>{project.description||'—'}</dd></div><div><dt>Repository</dt><dd>{project.repositoryName||'Not linked'}</dd></div><div><dt>Created</dt><dd>{new Date(project.createdAt).toLocaleString()}</dd></div><div><dt>Last updated</dt><dd>{new Date(project.updatedAt).toLocaleString()}</dd></div></dl></section>
  </>
}
