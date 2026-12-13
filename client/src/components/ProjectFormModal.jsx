import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

export default function ProjectFormModal({ project, onClose, onSave, saving, error }) {
  const [form, setForm] = useState({ name: '', description: '', repositoryName: '' })

  useEffect(() => {
    if (project) setForm({ name: project.name || '', description: project.description || '', repositoryName: project.repositoryName || '' })
  }, [project])

  function submit(event) {
    event.preventDefault()
    onSave({ name: form.name.trim(), description: form.description.trim(), repositoryName: form.repositoryName.trim() })
  }

  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}><section className="panel project-modal" role="dialog" aria-modal="true" aria-labelledby="project-modal-title"><div className="modal-heading"><div><h2 id="project-modal-title">{project ? 'Edit project' : 'Add a project'}</h2><p>{project ? 'Update your project details.' : 'Add a repository to your workspace.'}</p></div><button type="button" className="icon-btn" aria-label="Close dialog" onClick={onClose}><X size={18}/></button></div><form className="project-form" onSubmit={submit}><label>Project name<input autoFocus value={form.name} onChange={event=>setForm({...form,name:event.target.value})} placeholder="e.g. web-dashboard" required minLength={1} maxLength={100}/></label><label>Description <span className="optional-label">Optional</span><textarea value={form.description} onChange={event=>setForm({...form,description:event.target.value})} placeholder="What does this project do?" maxLength={500}/></label><label>Repository name <span className="optional-label">Optional</span><input value={form.repositoryName} onChange={event=>setForm({...form,repositoryName:event.target.value})} placeholder="organization/repository" maxLength={200}/></label>{error&&<div role="alert" className="project-error">{error}</div>}<div className="modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button-primary" disabled={saving}>{saving?'Saving…':project?'Save changes':'Create project'}</button></div></form></section></div>
}
