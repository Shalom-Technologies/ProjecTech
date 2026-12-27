import { useRef } from 'react'
import { Upload } from 'lucide-react'
import { blockTypes } from '@sitebuilder/schema'
import { Field, TextField, AreaField, SelectField, ColorField, AlignField } from './fields.jsx'

const FONTS = ['Roboto', 'Kalam', 'Georgia', 'Arial', 'Trebuchet MS', 'Verdana', 'Courier New'].map((f) => [f, f])

function ImagePicker({ value, media, onPick, onUpload, uploading }) {
  const ref = useRef(null)
  return (
    <Field label="Image">
      <div className="pick-grid">
        {media.map((m) => (
          <button key={m.id} type="button" className={m.url === value ? 'on' : ''} onClick={() => onPick(m.url)} title={m.filename}>
            <img src={m.url} alt={m.filename} />
          </button>
        ))}
      </div>
      <div className="pick-actions">
        <button type="button" className="btn" disabled={uploading} onClick={() => ref.current.click()}><Upload size={14} /> {uploading ? 'Uploading...' : 'Upload'}</button>
        {value && <button type="button" className="link-btn" onClick={() => onPick('')}>Remove image</button>}
        <input ref={ref} type="file" hidden accept="image/png,image/jpeg,image/gif,image/webp" multiple onChange={(e) => { onUpload(e.target.files); e.target.value = '' }} />
      </div>
    </Field>
  )
}

function SiteSettings({ content, page, actions }) {
  const isHome = content.pages[0].id === page.id
  return (
    <>
      <h4>Page</h4>
      <TextField label="Page title" value={page.title} max={100} onChange={(v) => actions.setPage(page.id, { title: v })} />
      {!isHome && (
        <TextField label="Address (letters, numbers, hyphens)" value={page.slug} max={60}
          onChange={(v) => actions.setPage(page.id, { slug: v.toLowerCase().replace(/[^a-z0-9-]/g, '') })} />
      )}
      <AreaField label="Search description" value={page.seo.description} max={300} onChange={(v) => actions.setSeo(page.id, v)} />
      <h4>Colours</h4>
      <ColorField label="Main colour" allowEmpty={false} value={content.theme.colors.primary} onChange={(v) => actions.setTheme(['colors', 'primary'], v)} />
      <ColorField label="Background" allowEmpty={false} value={content.theme.colors.background} onChange={(v) => actions.setTheme(['colors', 'background'], v)} />
      <ColorField label="Text" allowEmpty={false} value={content.theme.colors.text} onChange={(v) => actions.setTheme(['colors', 'text'], v)} />
      <h4>Fonts</h4>
      <SelectField label="Headings" value={content.theme.fonts.heading} options={FONTS} onChange={(v) => actions.setTheme(['fonts', 'heading'], v)} />
      <SelectField label="Body text" value={content.theme.fonts.body} options={FONTS} onChange={(v) => actions.setTheme(['fonts', 'body'], v)} />
    </>
  )
}

function SectionProps({ section, actions }) {
  const sel = { kind: 'section', id: section.id }
  const p = section.props
  const set = (patch) => actions.setProps(sel, patch)
  return (
    <>
      <h4>Section</h4>
      <ColorField label="Background" value={p.background || ''} onChange={(v) => set({ background: v })} />
      <ColorField label="Text colour" value={p.color || ''} fallback="#111827" onChange={(v) => set({ color: v })} />
      <SelectField label="Spacing" value={p.paddingY || 'l'} onChange={(v) => set({ paddingY: v })}
        options={[['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Extra large']]} />
      <SelectField label="Columns" value={String(p.columns || 1)} onChange={(v) => set({ columns: Number(v) })}
        options={[['1', '1 column'], ['2', '2 columns'], ['3', '3 columns'], ['4', '4 columns']]} />
      <AlignField value={p.align || 'left'} onChange={(v) => set({ align: v })} />
    </>
  )
}

function BlockProps({ block, actions, media, onUpload, uploading }) {
  const sel = { kind: 'block', id: block.id }
  const p = block.props
  const set = (patch) => actions.setProps(sel, patch)
  const imagePicker = (key) => <ImagePicker value={p[key]} media={media} uploading={uploading} onUpload={onUpload} onPick={(url) => set({ [key]: url })} />
  return (
    <>
      <h4>{blockTypes[block.type].label}</h4>
      {block.type === 'heading' && (
        <>
          <AreaField label="Text" rows={2} value={p.text} max={300} onChange={(v) => set({ text: v })} />
          <SelectField label="Size" value={String(p.level)} onChange={(v) => set({ level: Number(v) })} options={[['1', 'Large'], ['2', 'Medium'], ['3', 'Small']]} />
          <AlignField value={p.align} onChange={(v) => set({ align: v })} />
        </>
      )}
      {block.type === 'text' && (
        <>
          <AreaField label="Text" rows={6} value={p.text} max={5000} onChange={(v) => set({ text: v })} />
          <AlignField value={p.align} onChange={(v) => set({ align: v })} />
        </>
      )}
      {block.type === 'image' && (
        <>
          {imagePicker('src')}
          <TextField label="Description (for screen readers)" value={p.alt} max={200} onChange={(v) => set({ alt: v })} />
          <label className="pf-check"><input type="checkbox" checked={p.rounded} onChange={(e) => set({ rounded: e.target.checked })} /> Rounded corners</label>
        </>
      )}
      {block.type === 'button' && (
        <>
          <TextField label="Button text" value={p.text} max={80} onChange={(v) => set({ text: v })} />
          <TextField label="Link" value={p.href} max={500} placeholder="https://, mailto:, tel: or #" onChange={(v) => set({ href: v })} />
          <SelectField label="Style" value={p.variant} onChange={(v) => set({ variant: v })} options={[['solid', 'Filled'], ['outline', 'Outline']]} />
          <AlignField value={p.align} onChange={(v) => set({ align: v })} />
        </>
      )}
      {block.type === 'card' && (
        <>
          <TextField label="Title" value={p.title} max={120} onChange={(v) => set({ title: v })} />
          <AreaField label="Text" rows={4} value={p.text} max={1000} onChange={(v) => set({ text: v })} />
          {imagePicker('src')}
        </>
      )}
      {block.type === 'spacer' && (
        <Field label={`Height: ${p.height}px`}>
          <input type="range" min="8" max="240" step="4" value={p.height} onChange={(e) => set({ height: Number(e.target.value) })} />
        </Field>
      )}
      {block.type === 'divider' && <p className="muted">A thin line to separate content.</p>}
    </>
  )
}

export default function Properties({ editor, media, onUpload, uploading }) {
  const { content, page, selected, selection, actions } = editor
  let body
  if (selection?.kind === 'section' && selected?.section) body = <SectionProps section={selected.section} actions={actions} />
  else if (selection?.kind === 'block' && selected?.block) body = <BlockProps block={selected.block} actions={actions} media={media} onUpload={onUpload} uploading={uploading} />
  else body = <SiteSettings content={content} page={page} actions={actions} />
  return <aside className="ed-panel r" aria-label="Properties">{body}</aside>
}
