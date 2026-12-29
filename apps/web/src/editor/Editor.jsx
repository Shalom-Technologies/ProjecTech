import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { DndContext, DragOverlay, PointerSensor, KeyboardSensor, useSensor, useSensors } from '@dnd-kit/core'
import { ArrowLeft, Moon, Sun, Undo2, Redo2, Monitor, Tablet, Smartphone, ExternalLink, Inbox } from 'lucide-react'
import { SiteView } from '@sitebuilder/renderer'
import '@sitebuilder/renderer/site.css'
import { api, uploadImage } from '../api.js'
import '../fonts-sites.js'
import '../fonts-app.js'
import { useEditor } from './useEditor.js'
import { computeDrop } from './dnd.js'
import DragHandle from './DragHandle.jsx'
import Outline from './Outline.jsx'
import Properties from './Properties.jsx'
import PlansLink from '../components/PlansLink.jsx'
import './editor.css'

const DEVICES = { desktop: ['Desktop', Monitor, 1100], tablet: ['Tablet', Tablet, 768], mobile: ['Mobile', Smartphone, 390] }
const DEBOUNCE_MS = 3000 // save this long after the last change
const MAX_WAIT_MS = 15000 // but never wait longer than this while someone keeps editing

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
  const { content, page, selection, dirty, canUndo, canRedo, actions } = editor
  const [status, setStatus] = useState('All changes saved')
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState('')
  const [conflict, setConflict] = useState(false)
  const [media, setMedia] = useState([])
  const [uploading, setUploading] = useState(false)
  const [device, setDevice] = useState('desktop')
  const [theme, setTheme] = useState(() => localStorage.getItem('editor-theme') || 'light')
  const [savedVersion, setSavedVersion] = useState(site.version)
  const [pub, setPub] = useState({ published: site.published, version: site.publishedVersion, url: site.url })
  const [publishing, setPublishing] = useState(false)
  const [drag, setDrag] = useState(null) // { label }
  const [drop, setDrop] = useState(null) // current drop target
  const canvasRef = useRef(null)
  const frameRef = useRef(null)

  useEffect(() => { localStorage.setItem('editor-theme', theme) }, [theme])
  const loadMedia = useCallback(() => api(`/sites/${siteId}/media`).then((r) => setMedia(r.media)).catch(() => {}), [siteId])
  useEffect(() => { loadMedia() }, [loadMedia])

  // ---- Saving ----
  // The latest values live in refs so a save always sends what is on screen right now.
  const live = useRef({ content, saved: site.content, version: site.version, saving: false, stopped: false, fails: 0 })
  live.current.content = content
  const timers = useRef({ debounce: null, max: null, retry: null })

  const clearTimers = () => { for (const k of ['debounce', 'max', 'retry']) { clearTimeout(timers.current[k]); timers.current[k] = null } }

  const saveNow = useCallback(async ({ keepalive = false } = {}) => {
    const L = live.current
    clearTimers()
    if (L.saving || L.stopped || L.content === L.saved) return
    const snapshot = L.content
    L.saving = true
    setStatus('Saving...')
    try {
      const res = await api(`/sites/${siteId}`, { method: 'PUT', body: { content: snapshot, baseVersion: L.version }, keepalive })
      L.version = res.version
      setSavedVersion(res.version)
      L.saved = snapshot
      L.fails = 0
      actions.markSaved(snapshot)
      setError('')
      setStatus(L.content === snapshot ? 'All changes saved' : 'Unsaved changes')
    } catch (e) {
      if (e.code === 'conflict') {
        L.stopped = true
        setConflict(true)
        setStatus('Not saved')
      } else if (e.network || e.status >= 500) {
        // Temporary trouble: try again with a growing delay.
        L.fails += 1
        setError(e.message)
        setStatus('Not saved yet')
        if (L.fails <= 3) timers.current.retry = setTimeout(() => saveNow(), 5000 * L.fails)
      } else {
        // A real rejection (too large, page limit...). Show it and wait for the next change.
        setError(e.message)
        setErrorCode(e.code || '')
        setStatus('Not saved')
      }
    }
    L.saving = false
    // More edits arrived while saving.
    if (!L.stopped && L.fails === 0 && L.content !== L.saved) saveNow()
  }, [siteId, actions])
  const saveRef = useRef(saveNow)
  saveRef.current = saveNow

  // Saves anything unsaved, then puts the saved version online.
  const publish = async () => {
    setPublishing(true)
    setError('')
    const L = live.current
    for (let i = 0; i < 40 && (L.content !== L.saved || L.saving) && !L.stopped; i++) {
      if (L.saving) await new Promise((r) => setTimeout(r, 250))
      else { L.fails = 0; await saveRef.current() }
    }
    if (L.stopped || L.content !== L.saved) {
      setError('Your latest changes could not be saved, so nothing was published.')
      setPublishing(false)
      return
    }
    try {
      const r = await api(`/sites/${siteId}/publish`, { method: 'POST' })
      setPub({ published: true, version: r.publishedVersion, url: r.url })
      setStatus('Published')
    } catch (e) {
      setError(e.message)
    }
    setPublishing(false)
  }
  const behind = pub.published && pub.version !== savedVersion

  // Autosave: a few seconds after the last change, and at least every 15 seconds while editing.
  useEffect(() => {
    if (!dirty || live.current.stopped) return
    setStatus('Unsaved changes')
    live.current.fails = 0
    clearTimeout(timers.current.debounce)
    timers.current.debounce = setTimeout(() => saveRef.current(), DEBOUNCE_MS)
    if (!timers.current.max) timers.current.max = setTimeout(() => saveRef.current(), MAX_WAIT_MS)
  }, [content, dirty])
  useEffect(() => clearTimers, [])

  // Save when the tab is hidden or closed.
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') saveRef.current({ keepalive: true }) }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])
  useEffect(() => {
    if (!dirty) return
    const warn = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const onUpload = async (files) => {
    setUploading(true); setError('')
    for (const f of files) {
      try { await uploadImage(`/sites/${siteId}/media`, f) } catch (e) { setError(`${f.name}: ${e.message}`) }
    }
    await loadMedia()
    setUploading(false)
  }

  // ---- Keyboard ----
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()
      if (mod && k === 's') { e.preventDefault(); saveRef.current(); return }
      // Our own undo/redo everywhere, including inside text, so the browser's does not fight it.
      if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? actions.redo() : actions.undo(); return }
      if (mod && k === 'y') { e.preventDefault(); actions.redo(); return }
      const t = e.target
      const typing = t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)
      if (typing || !selection || selection.kind === 'page') return
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); actions.remove() }
      if (e.key === 'Escape') actions.select(null)
      if (mod && k === 'd') { e.preventDefault(); actions.duplicate() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selection, actions])

  // ---- Drag and drop ----
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  )
  const pointer = useRef({ x: 0, y: 0 })
  const dragRef = useRef(null)

  const recompute = useCallback(() => {
    const d = dragRef.current
    if (!d || !frameRef.current) return
    setDrop(computeDrop(frameRef.current, live.current.content, page.id, d.kind, pointer.current))
  }, [page.id])

  const onDragStart = (e) => {
    const d = e.active.data.current
    dragRef.current = d
    setDrag({ label: d.label })
    const ev = e.activatorEvent
    if (ev && 'clientX' in ev) pointer.current = { x: ev.clientX, y: ev.clientY }
  }
  const onDragMove = (e) => {
    const ev = e.activatorEvent
    if (ev && 'clientX' in ev) pointer.current = { x: ev.clientX + e.delta.x, y: ev.clientY + e.delta.y }
    else if (e.active.rect.current.translated) {
      const r = e.active.rect.current.translated
      pointer.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    }
    recompute()
  }
  // Scroll the page when dragging near its top or bottom edge.
  useEffect(() => {
    if (!drag) return
    const id = setInterval(() => {
      const c = canvasRef.current
      if (!c) return
      const r = c.getBoundingClientRect()
      const y = pointer.current.y
      if (y < r.top + 70) c.scrollTop -= 14
      else if (y > r.bottom - 70) c.scrollTop += 14
      else return
      recompute()
    }, 30)
    return () => clearInterval(id)
  }, [drag, recompute])

  const endDrag = () => { dragRef.current = null; setDrag(null); setDrop(null) }
  const onDragEnd = (e) => {
    const d = e.active.data.current
    const target = dragRef.current && frameRef.current ? computeDrop(frameRef.current, live.current.content, page.id, d.kind, pointer.current) : null
    endDrag()
    if (!target) return
    if (d.from === 'library') {
      if (d.kind === 'section') actions.insertSectionAt(d.type, target.index)
      else actions.insertBlockAt(d.type, target.sectionId, target.index)
    } else {
      actions.relocate({ kind: d.kind, id: d.id }, { sectionId: target.sectionId, index: target.index })
    }
  }

  const edit = useMemo(() => ({ selected: selection, onSelect: actions.select, onText: actions.setText, Handle: DragHandle }), [selection, actions])
  const [, DeviceIcon, width] = DEVICES[device]

  return (
    <div className="ed" data-theme={theme}>
      <header className="ed-bar">
        <Link to="/dashboard" className="ed-back" aria-label="Back to dashboard"><ArrowLeft size={18} /></Link>
        <b>{site.name}</b>
        <span className="ed-state" role="status">{status}</span>
        <span className="ed-sp" />
        {error && <span className="ed-error" role="alert">{error}<PlansLink code={errorCode} /></span>}
        <div className="seg" role="group" aria-label="Preview size">
          {Object.entries(DEVICES).map(([key, [label, Icon]]) => (
            <button key={key} className={key === device ? 'on' : ''} aria-label={`${label} preview`} aria-pressed={key === device} title={label} onClick={() => setDevice(key)}><Icon size={16} /></button>
          ))}
        </div>
        <button className="btn btn-sm" disabled={!canUndo} onClick={actions.undo} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo2 size={15} /></button>
        <button className="btn btn-sm" disabled={!canRedo} onClick={actions.redo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><Redo2 size={15} /></button>
        <button className="btn btn-sm" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Switch editor theme">
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
        <button className="btn btn-sm" disabled={!dirty} onClick={() => { live.current.fails = 0; saveNow() }}>Save now</button>
        <Link className="btn btn-sm ed-live" to={`/sites/${siteId}/activity`} title="Messages and visits" aria-label="Messages and visits"><Inbox size={15} /></Link>
        {pub.published && <a className="btn btn-sm ed-live" href={pub.url} target="_blank" rel="noreferrer" title="Open your live site">View site <ExternalLink size={13} /></a>}
        <button className="btn btn-primary btn-sm" disabled={publishing || (pub.published && !behind && !dirty)} onClick={publish}>
          {publishing ? 'Publishing...' : !pub.published ? 'Publish' : behind || dirty ? 'Publish changes' : 'Published'}
        </button>
      </header>
      <div>
        {conflict && (
          <div className="ed-banner" role="alert">
            This site was changed in another tab or window, so autosave has stopped to protect your work.
            <button className="btn btn-sm" onClick={() => window.location.reload()}>Reload to get the latest</button>
          </div>
        )}
      </div>
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} onDragCancel={endDrag}>
        <div className="ed-body">
          <Outline editor={editor} limits={limits} siteId={siteId} />
          <div className="ed-canvas" ref={canvasRef} onClick={() => actions.select({ kind: 'page', id: page.id })}>
            <div className="ed-frame" ref={frameRef} style={{ maxWidth: width }} onClick={(e) => e.stopPropagation()}>
              <SiteView site={content} pageId={page.id} edit={edit} />
            </div>
            <p className="ed-hint"><DeviceIcon size={14} /> {DEVICES[device][0]} preview, {width}px wide</p>
          </div>
          <Properties editor={editor} media={media} onUpload={onUpload} uploading={uploading} siteId={siteId} />
        </div>
        {drop && <div className="ed-drop" style={{ top: drop.line.top, left: drop.line.left, width: drop.line.width, height: drop.line.height }} />}
        <DragOverlay dropAnimation={null}>{drag && <div className="ed-drag-chip">{drag.label}</div>}</DragOverlay>
      </DndContext>
    </div>
  )
}
