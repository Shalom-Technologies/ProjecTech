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

// A list of short texts (list items, price features) with add and remove.
export function StringList({ label, items, onChange, max = 12, addLabel = 'Add' }) {
  const set = (i, v) => onChange(items.map((x, j) => (j === i ? v : x)))
  return (
    <Field label={label}>
      <div className="rows">
        {items.map((it, i) => (
          <div className="row" key={i}>
            <input className="input" value={it} onChange={(e) => set(i, e.target.value)} />
            <button type="button" className="row-x" aria-label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))}>&times;</button>
          </div>
        ))}
        {items.length < max && <button type="button" className="link-btn" onClick={() => onChange([...items, ''])}>+ {addLabel}</button>}
      </div>
    </Field>
  )
}

// A list of small records. `fields` describes the inputs: [{ key, placeholder, type: 'text' | 'area' | 'select', options }].
export function RecordList({ label, items, onChange, fields, blank, max = 8, addLabel = 'Add' }) {
  const set = (i, key, v) => onChange(items.map((x, j) => (j === i ? { ...x, [key]: v } : x)))
  return (
    <Field label={label}>
      <div className="rows">
        {items.map((it, i) => (
          <div className="row rec" key={i}>
            <div className="rec-fields">
              {fields.map((f) =>
                f.type === 'select' ? (
                  <select key={f.key} className="input" value={it[f.key]} onChange={(e) => set(i, f.key, e.target.value)}>{f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                ) : f.type === 'area' ? (
                  <textarea key={f.key} className="input" rows={2} placeholder={f.placeholder} value={it[f.key]} onChange={(e) => set(i, f.key, e.target.value)} />
                ) : (
                  <input key={f.key} className="input" placeholder={f.placeholder} value={it[f.key]} onChange={(e) => set(i, f.key, e.target.value)} />
                ),
              )}
            </div>
            <button type="button" className="row-x" aria-label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))}>&times;</button>
          </div>
        ))}
        {items.length < max && <button type="button" className="link-btn" onClick={() => onChange([...items, { ...blank }])}>+ {addLabel}</button>}
      </div>
    </Field>
  )
}
