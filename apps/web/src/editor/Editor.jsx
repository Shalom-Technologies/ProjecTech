import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Moon, Sun, Save } from 'lucide-react'
import { SiteView } from '@sitebuilder/renderer'
import '@sitebuilder/renderer/site.css'
import { api, uploadImage } from '../api.js'
import { useEditor } from './useEditor.js'
import Outline from './Outline.jsx'
import Properties from './Properties.jsx'
import './editor.css'

export default function Editor() {
  const { id } = useParams()
  const [loaded, setLoaded] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/sites/${id}`).then(setLoaded).catch((e) => setError(e.message))
  }, [id])

  if (error) return <main className="dash-main"><p className="alert alert-error">{error}</p><Link to="/dashboard">Back to dashboard</Link></main>
  if (!loaded) return <main className="dash-main"><p>Loading editor...</p></main>
  return <EditorInner siteId={id} site={loaded.site} limits={loaded.limits} />
}

function EditorInner({ siteId, site, limits }) {
  const editor = useEditor(site.content)
  const { content, page, selection, dirty, actions } = editor
  const [version, setVersion] = useState(site.version)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [media, setMedia] = useState([])
  const [uploading, setUploading] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('editor-theme') || 'light')

  useEffect(() => { localStorage.setItem('editor-theme', theme) }, [theme])
  const loadMedia = useCallback(() => api(`/sites/${siteId}/media`).then((r) => setMedia(r.media)).catch(() => {}), [siteId])
  useEffect(() => { loadMedia() }, [loadMedia])

  const save = useCallback(async () => {
    setSaving(true); setError('')
    try {
      const res = await api(`/sites/${siteId}`, { method: 'PUT', body: { content, baseVersion: version } })
      setVersion(res.version)
      actions.markSaved(content)
      setStatus('Saved')
    } catch (e) {
      setError(e.message)
    }
    setSaving(false)
  }, [siteId, content, version, actions])

  const onUpload = async (files) => {
    setUploading(true); setError('')
    for (const f of files) {
      try { await uploadImage(`/sites/${siteId}/media`, f) } catch (e) { setError(`${f.name}: ${e.message}`) }
    }
    await loadMedia()
    setUploading(false)
  }

  // Keyboard shortcuts. Typing in a field or in the page itself is left alone.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (dirty && !saving) save(); return }
      const t = e.target
      const typing = t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)
      if (typing || !selection) return
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); actions.remove() }
      if (e.key === 'Escape') actions.select(null)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); actions.duplicate() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dirty, saving, save, selection, actions])

  // Warn before closing the tab with unsaved work.
  useEffect(() => {
    if (!dirty) return
    const warn = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const edit = { selected: selection, onSelect: actions.select, onText: actions.setText }

  return (
    <div className="ed" data-theme={theme}>
      <header className="ed-bar">
        <Link to="/dashboard" className="ed-back" aria-label="Back to dashboard"><ArrowLeft size={18} /></Link>
        <b>{site.name}</b>
        <span className="ed-state">{dirty ? 'Unsaved changes' : status}</span>
        <span className="ed-sp" />
        {error && <span className="ed-error" role="alert">{error}</span>}
        <button className="btn btn-sm" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Switch editor theme">
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
        <button className="btn btn-primary btn-sm" disabled={!dirty || saving} onClick={save}><Save size={15} /> {saving ? 'Saving...' : 'Save'}</button>
      </header>
      <div className="ed-body">
        <Outline editor={editor} limits={limits} />
        <div className="ed-canvas" onClick={() => actions.select({ kind: 'page', id: page.id })}>
          <div className="ed-frame" onClick={(e) => e.stopPropagation()}>
            <SiteView site={content} pageId={page.id} edit={edit} />
          </div>
        </div>
        <Properties editor={editor} media={media} onUpload={onUpload} uploading={uploading} />
      </div>
    </div>
  )
}
