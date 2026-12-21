import { useEffect, useState } from 'react'
import { createBlankSite } from '@sitebuilder/schema'

export default function App() {
  const [api, setApi] = useState('checking...')
  const site = createBlankSite('My first site')

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setApi(d.ok ? 'connected' : 'error'))
      .catch(() => setApi('not running'))
  }, [])

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 32 }}>
      <h1>Site Builder</h1>
      <p>Frontend: running</p>
      <p>API: {api}</p>
      <p>Schema: blank site "{site.name}" with {site.pages.length} page(s)</p>
    </main>
  )
}
