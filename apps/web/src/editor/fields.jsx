import { AlignLeft, AlignCenter, AlignRight } from 'lucide-react'

export const Field = ({ label, children }) => (
  <label className="pf">
    <span>{label}</span>
    {children}
  </label>
)

export function TextField({ label, value, onChange, placeholder, max }) {
  return (
    <Field label={label}>
      <input className="input" value={value} placeholder={placeholder} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}

export function AreaField({ label, value, onChange, rows = 3, max }) {
  return (
    <Field label={label}>
      <textarea className="input" rows={rows} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}

export function SelectField({ label, value, onChange, options }) {
  return (
    <Field label={label}>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Field>
  )
}

// Empty value means "use the theme colour".
export function ColorField({ label, value, onChange, allowEmpty = true, fallback = '#ffffff' }) {
  return (
    <Field label={label}>
      <div className="color-row">
        <input type="color" value={value || fallback} onChange={(e) => onChange(e.target.value)} aria-label={label} />
        <code>{value || 'Theme default'}</code>
        {allowEmpty && value && <button type="button" className="link-btn" onClick={() => onChange('')}>Reset</button>}
      </div>
    </Field>
  )
}

export function AlignField({ value, onChange }) {
  const opts = [['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]]
  return (
    <Field label="Alignment">
      <div className="seg" role="group" aria-label="Alignment">
        {opts.map(([v, Icon]) => (
          <button key={v} type="button" className={v === value ? 'on' : ''} aria-label={v} aria-pressed={v === value} onClick={() => onChange(v)}><Icon size={16} /></button>
        ))}
      </div>
    </Field>
  )
}
