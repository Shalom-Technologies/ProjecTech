import { useEffect, useMemo, useRef, useState } from 'react'
import { SiteView } from '@sitebuilder/renderer'
import '@sitebuilder/renderer/site.css'
import { createSiteFromTemplate, createShowcaseSite, showcases } from '@sitebuilder/schema'
import '../../fonts-sites.js'

// A real, working site drawn inside a frame that shows only its web address.
export default function SiteFrame({ template, name, address, sample = true, className = '', children }) {
  const site = useMemo(() => (sample && showcases[template] ? createShowcaseSite(template) : createSiteFromTemplate(template, name || 'Your business')), [template, name, sample])
  // The site is drawn 1000px wide and shrunk to whatever width the frame has.
  const view = useRef(null)
  const [scale, setScale] = useState(0.4)
  useEffect(() => {
    const el = view.current
    if (!el) return undefined
    const ro = new ResizeObserver(() => setScale(el.clientWidth / 1000))
    ro.observe(el)
    setScale(el.clientWidth / 1000)
    return () => ro.disconnect()
  }, [])
  return (
    <div className={`pt-frame ${className}`}>
      <div className="pt-frame-bar" aria-hidden="true">{address}</div>
      <div className="pt-frame-view" ref={view} aria-hidden="true" inert>
        <div className="pt-scale" style={{ transform: `scale(${scale})` }}><SiteView site={site} pageId={site.pages[0].id} /></div>
      </div>
      {children}
    </div>
  )
}
