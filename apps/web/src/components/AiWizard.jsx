import { useEffect, useMemo, useRef, useState } from 'react'
import { Sparkles, Upload, ArrowLeft } from 'lucide-react'
import { SiteView } from '@sitebuilder/renderer'
import '../fonts-sites.js'
import { createBlankSite, createSection } from '@sitebuilder/schema'
import { api } from '../api.js'
import Scaled from './Scaled.jsx'

// The steps between "Build my site" and the editor: a few questions, a choice of three looks, then the build.
// Every question is optional, and every step can be skipped, so nobody is forced through it.

// Reads the most common strong colour from a logo, in the browser. Nothing is uploaded.
async function logoColor(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url })
    const size = 48
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, size, size)
    const { data } = ctx.getImageData(0, 0, size, size)
    const buckets = new Map()
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]]
      if (a < 200) continue
      const max = Math.max(r, g, b), min = Math.min(r, g, b)
      if (max > 235 && min > 225) continue // white
      if (max < 40) continue // black
      if (max - min < 28) continue // grey
      const key = `${r >> 4},${g >> 4},${b >> 4}`
      const e = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 }
      e.n++; e.r += r; e.g += g; e.b += b
      buckets.set(key, e)
    }
    let best = null
    for (const e of buckets.values()) if (!best || e.n > best.n) best = e
    if (!best) return ''
    const hex = (v) => Math.round(v / best.n).toString(16).padStart(2, '0')
    return `#${hex(best.r)}${hex(best.g)}${hex(best.b)}`
  } finally {
    URL.revokeObjectURL(url)
  }
}

// A small sample page in the concept's colours, fonts and style, so people choose by sight.
function sample(concept, name) {
  const site = createBlankSite(name)
  site.theme = { colors: concept.colors, fonts: concept.fonts, style: concept.style }
  const hero = createSection('hero')
  hero.blocks[0].props.text = concept.headline
  hero.blocks[1].props.text = concept.mood
  hero.props.paddingY = 'l'
  const features = createSection('features')
  const steps = createSection('steps')
  steps.props.background = 'primary'
  steps.props.color = '#ffffff'
  site.pages[0].sections = [hero, features, steps]
  return site
}

export default function AiWizard({ name, description, onBack, onBuild, busy, error, errorCode }) {
  const [step, setStep] = useState('questions')
  const [interview, setInterview] = useState(null)
  const [answers, setAnswers] = useState({})
  const [brand, setBrand] = useState('')
  const [useBrand, setUseBrand] = useState(false)
  const [concepts, setConcepts] = useState(null)
  const [pick, setPick] = useState(0)
  const [working, setWorking] = useState(true)
  const [problem, setProblem] = useState('')
  const fileRef = useRef(null)
  const started = useRef(false)

  const answered = useMemo(
    () => (interview?.questions || []).map((q) => ({ q: q.text, a: (answers[q.id] || '').trim() })).filter((x) => x.a),
    [interview, answers],
  )

  const loadInterview = async () => {
    setWorking(true); setProblem('')
    try { setInterview(await api('/ai/interview', { method: 'POST', body: { name, description }, timeout: 60000 })) } catch (e) { setProblem(e.message) }
    setWorking(false)
  }
  useEffect(() => {
    if (started.current) return
    started.current = true
    loadInterview()
  }, [])

  const loadConcepts = async (list) => {
    setStep('concepts'); setWorking(true); setProblem('')
    try {
      const body = { name, description, answers: list }
      if (useBrand && brand) body.brandColor = brand
      const out = await api('/ai/concepts', { method: 'POST', body, timeout: 60000 })
      setConcepts(out.concepts); setPick(0)
    } catch (e) { setProblem(e.message) }
    setWorking(false)
  }

  const onLogo = async (file) => {
    if (!file) return
    try { const c = await logoColor(file); if (c) { setBrand(c); setUseBrand(true) } else setProblem('We could not find a colour in that logo. Pick one below.') } catch { setProblem('We could not read that image. Pick a colour below.') }
  }

  const build = (concept) => onBuild({ answers: answered, concept })

  if (busy) {
    return (
      <div className="wiz" role="status">
        <h3><Sparkles size={18} /> Building your site...</h3>
        <p className="muted">This usually takes 30 to 60 seconds. Please keep this tab open.</p>
      </div>
    )
  }

  if (step === 'questions') {
    return (
      <div className="wiz">
        <button type="button" className="link-btn" onClick={onBack}><ArrowLeft size={14} /> Back</button>
        {working ? (
          <p className="muted" role="status"><Sparkles size={16} /> Reading about your business...</p>
        ) : problem ? (
          <>
            <p className="error" role="alert">{problem}</p>
            <div className="dash-new-actions">
              <button type="button" className="btn" onClick={loadInterview}>Try again</button>
              <button type="button" className="btn btn-primary" onClick={() => loadConcepts([])}>Skip the questions</button>
            </div>
          </>
        ) : (
          <>
            <h3>{interview.summary}</h3>
            <p className="muted">A few quick questions make your site more yours. Every one is optional.</p>
            {interview.questions.map((q) => (
              <fieldset key={q.id} className="wiz-q">
                <legend>{q.text}</legend>
                {q.options.length > 0 && (
                  <div className="wiz-chips" role="group" aria-label={q.text}>
                    {q.options.map((o) => (
                      <button key={o} type="button" className={`wiz-chip ${answers[q.id] === o ? 'on' : ''}`} aria-pressed={answers[q.id] === o}
                        onClick={() => setAnswers({ ...answers, [q.id]: answers[q.id] === o ? '' : o })}>{o}</button>
                    ))}
                  </div>
                )}
                <input className="input" maxLength={300} aria-label={`${q.text} (your own words)`} placeholder={q.options.length ? 'Or type your own answer' : 'Your answer'}
                  value={answers[q.id] && !q.options.includes(answers[q.id]) ? answers[q.id] : ''} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
              </fieldset>
            ))}
            <fieldset className="wiz-q">
              <legend>Already have a brand colour or logo? (optional)</legend>
              <div className="wiz-brand">
                <input ref={fileRef} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => { onLogo(e.target.files[0]); e.target.value = '' }} />
                <button type="button" className="btn" onClick={() => fileRef.current.click()}><Upload size={14} /> Take the colour from my logo</button>
                <label className="wiz-colour">Or pick one <input type="color" value={brand || '#2563eb'} onChange={(e) => { setBrand(e.target.value); setUseBrand(true) }} /></label>
                {brand && (
                  <label className="wiz-use"><input type="checkbox" checked={useBrand} onChange={(e) => setUseBrand(e.target.checked)} /> Use <i className="wiz-swatch" style={{ background: brand }} /> {brand} as my main colour</label>
                )}
              </div>
              <small className="muted">Your logo is read in your browser. It is not uploaded.</small>
            </fieldset>
            <div className="dash-new-actions">
              <button type="button" className="btn btn-primary" onClick={() => loadConcepts(answered)}>Show me design ideas</button>
              <button type="button" className="btn" onClick={() => loadConcepts([])}>Skip, surprise me</button>
            </div>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="wiz">
      <button type="button" className="link-btn" onClick={() => { setStep('questions'); setProblem('') }}><ArrowLeft size={14} /> Back to the questions</button>
      {working ? (
        <p className="muted" role="status"><Sparkles size={16} /> Designing three different looks...</p>
      ) : problem || !concepts ? (
        <>
          <p className="error" role="alert">{problem || 'Something went wrong.'}</p>
          <div className="dash-new-actions">
            <button type="button" className="btn" onClick={() => loadConcepts(answered)}>Try again</button>
            <button type="button" className="btn btn-primary" onClick={() => build(undefined)}>Build straight away</button>
          </div>
        </>
      ) : (
        <>
          <h3>Pick a look</h3>
          <p className="muted">Each one is built differently, not just coloured differently. You can change everything afterwards.</p>
          <div className="wiz-concepts" role="radiogroup" aria-label="Design ideas">
            {concepts.map((c, i) => (
              <label key={i} className={`wiz-concept ${pick === i ? 'on' : ''}`}>
                <input type="radio" name="concept" checked={pick === i} onChange={() => setPick(i)} />
                <Scaled className="wiz-thumb"><SiteView site={sample(c, name)} pageId="" /></Scaled>
                <b>{c.name}</b>
                <small>{c.mood}</small>
              </label>
            ))}
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          {errorCode === 'ai_limit' && <p className="muted">Your plan's AI sites for this month are used up.</p>}
          <div className="dash-new-actions">
            <button type="button" className="btn btn-primary" onClick={() => build(concepts[pick])}>Build with this look</button>
            <button type="button" className="btn" onClick={() => loadConcepts(answered)}>Show me other ideas</button>
          </div>
        </>
      )}
    </div>
  )
}
