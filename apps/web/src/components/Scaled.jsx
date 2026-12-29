import { useEffect, useRef, useState } from 'react'

// Draws a site at its natural 1000px width and shrinks it to fit whatever width the box has.
export default function Scaled({ className, children }) {
  const box = useRef(null)
  const [k, setK] = useState(0.22)
  useEffect(() => {
    const el = box.current
    if (!el) return undefined
    const fit = () => setK(el.clientWidth / 1000)
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    fit()
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={box} className={className} aria-hidden="true" inert>
      <div className="scaled-inner" style={{ transform: `scale(${k})` }}>{children}</div>
    </div>
  )
}
