import { useEffect, useMemo, useState } from 'react'
import { SiteView } from '@sitebuilder/renderer'
import '../fonts-sites.js'
import '../fonts-app.js'
import '@sitebuilder/renderer/site.css'
import '../styles/compare.css'

// Developer tool (dev server only): shows the sites written by apps/api/scripts/compare-models.mjs
// side by side, and keeps a score sheet in this browser.
const KEY = 'compare-scores-v1'

export default function DevCompare() {
  const [index, setIndex] = useState(null)
  const [error, setError] = useState('')
  const [n, setN] = useState(0)
  const [sites, setSites] = useState({})
  const [scores, setScores] = useState(() => JSON.parse(localStorage.getItem(KEY) || '{}'))

  useEffect(() => {
    fetch('/compare-results/index.json').then((r) => (r.ok ? r.json() : Promise.reject())).then(setIndex)
      .catch(() => setError('No results yet. Run "node scripts/compare-models.mjs" in apps/api first.'))
  }, [])

  const item = index?.items[n]
  useEffect(() => {
    if (!item) return
    for (const r of Object.values(item.results)) {
      if (!r.file) continue
      fetch(`/compare-results/${r.file}`).then((x) => x.json()).then((site) => setSites((s) => ({ ...s, [r.file]: site })))
    }
  }, [item])

  const setScore = (slug, value) => {
    const next = { ...scores, [slug]: value }
    setScores(next)
    localStorage.setItem(KEY, JSON.stringify(next))
  }

  const tally = useMemo(() => {
    const t = {}
    for (const v of Object.values(scores)) t[v] = (t[v] || 0) + 1
    return t
  }, [scores])

  if (error) return <p className="cmp-note">{error}</p>
  if (!index) return <p className="cmp-note">Loading...</p>
  const [a, b] = index.models

  return (
    <div className="cmp">
      <header className="cmp-bar">
        <div>
          <strong>{item.name}</strong>
          <span>{n + 1} of {index.items.length}</span>
        </div>
        <p>{item.about}</p>
        <nav>
          <button className="btn" disabled={n === 0} onClick={() => setN(n - 1)}>Previous</button>
          <button className="btn" disabled={n === index.items.length - 1} onClick={() => setN(n + 1)}>Next</button>
        </nav>
      </header>

      <div className="cmp-score" role="group" aria-label="Which is better?">
        <span>Which is better?</span>
        {[[a, a], ['same', 'About the same'], [b, b]].map(([value, label]) => (
          <label key={value} className={scores[item.slug] === value ? 'on' : ''}>
            <input type="radio" name="score" checked={scores[item.slug] === value} onChange={() => setScore(item.slug, value)} /> {label}
          </label>
        ))}
        <small>Tally so far: {[a, 'same', b].map((v) => `${v === 'same' ? 'same' : v}: ${tally[v] || 0}`).join('   |   ')}</small>
      </div>

      <div className="cmp-cols">
        {index.models.map((model) => {
          const r = item.results[model]
          return (
            <section key={model}>
              <h2>{model}</h2>
              {r?.error ? <p className="cmp-fail">Failed: {r.error}</p> : (
                <>
                  <small>{r.seconds.toFixed(0)}s, {r.tokensOut} tokens out, about ${r.cost.toFixed(3)}</small>
                  <div className="cmp-site">
                    {sites[r.file] ? <SiteView site={sites[r.file]} pageId={sites[r.file].pages[0].id} /> : <p className="cmp-note">Loading...</p>}
                  </div>
                </>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
