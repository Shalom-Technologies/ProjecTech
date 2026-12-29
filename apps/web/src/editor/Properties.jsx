import { useRef } from 'react'
import { Upload, Shuffle } from 'lucide-react'
import { blockTypes, themePresets, FONTS, SOCIAL_KINDS, parseYouTubeId, STYLE_OPTIONS, STYLE_LABELS, STYLE_KITS, KIT_IDS, SECTION_VARIANTS, DEFAULT_STYLE } from '@sitebuilder/schema'
import AskAi from './AskAi.jsx'
import { Field, TextField, AreaField, SelectField, ColorField, AlignField, StringList, RecordList } from './fields.jsx'

const FONT_OPTIONS = FONTS.map((f) => [f.name, `${f.name} (${f.kind})`])
const SOCIAL_OPTIONS = SOCIAL_KINDS.map((k) => [k, k === 'x' ? 'X' : k[0].toUpperCase() + k.slice(1)])

function ImagePicker({ label = 'Image', value, media, onPick, onUpload, uploading }) {
  const ref = useRef(null)
  return (
    <Field label={label}>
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
  const style = { ...DEFAULT_STYLE, ...content.theme.style }
  const active = Object.entries(themePresets).find(([, t]) => JSON.stringify(t.colors) === JSON.stringify(content.theme.colors) && JSON.stringify(t.fonts) === JSON.stringify(content.theme.fonts))?.[0]
  return (
    <>
      <h4>Page</h4>
      <TextField label="Page title" value={page.title} max={100} onChange={(v) => actions.setPage(page.id, { title: v })} />
      {!isHome && (
        <TextField label="Address (letters, numbers, hyphens)" value={page.slug} max={60}
          onChange={(v) => actions.setPage(page.id, { slug: v.toLowerCase().replace(/[^a-z0-9-]/g, '') })} />
      )}
      <AreaField label="Search description" value={page.seo.description} max={300} onChange={(v) => actions.setSeo(page.id, v)} />
      <h4>Look and feel</h4>
      <div className="themes" role="group" aria-label="Themes">
        {Object.entries(themePresets).map(([id, t]) => (
          <button key={id} type="button" className="theme-btn" style={id === active ? { borderColor: 'var(--primary)', boxShadow: '0 0 0 1px var(--primary)' } : undefined} onClick={() => actions.applyTheme(t)}>
            <span className="dots">{[t.colors.primary, t.colors.background, t.colors.text].map((c, i) => <i key={i} style={{ background: c }} />)}</span>
            {t.label}
          </button>
        ))}
      </div>
      <ColorField label="Main colour" allowEmpty={false} value={content.theme.colors.primary} onChange={(v) => actions.setTheme(['colors', 'primary'], v)} />
      <ColorField label="Background" allowEmpty={false} value={content.theme.colors.background} onChange={(v) => actions.setTheme(['colors', 'background'], v)} />
      <ColorField label="Text" allowEmpty={false} value={content.theme.colors.text} onChange={(v) => actions.setTheme(['colors', 'text'], v)} />
      <SelectField label="Heading font" value={content.theme.fonts.heading} options={FONT_OPTIONS} onChange={(v) => actions.setTheme(['fonts', 'heading'], v)} />
      <SelectField label="Body font" value={content.theme.fonts.body} options={FONT_OPTIONS} onChange={(v) => actions.setTheme(['fonts', 'body'], v)} />
      <h4>Style</h4>
      <p className="muted">How the site is built: corners, cards, buttons and more. Colours and fonts stay as they are.</p>
      <button type="button" className="btn" onClick={actions.shuffleStyle}><Shuffle size={14} /> Shuffle style</button>
      <p className="muted">Same words, a different arrangement: layouts, spacing and card styles are picked again.</p>
      <button type="button" className="btn" onClick={actions.remixLayout}><Shuffle size={14} /> Remix layout</button>
      <div className="themes" role="group" aria-label="Style kits">
        {KIT_IDS.map((id) => (
          <button key={id} type="button" className="theme-btn" style={style.kit === id ? { borderColor: 'var(--primary)', boxShadow: '0 0 0 1px var(--primary)' } : undefined} onClick={() => actions.applyStyle(id)}>
            {STYLE_KITS[id].label}
          </button>
        ))}
      </div>
      {Object.keys(STYLE_OPTIONS).map((key) => (
        <SelectField key={key} label={STYLE_LABELS[key]} value={style[key]} options={STYLE_OPTIONS[key]} onChange={(v) => actions.setStyle({ [key]: v })} />
      ))}
    </>
  )
}

function SectionProps({ section, actions, media, onUpload, uploading, siteId, pageTitle }) {
  const sel = { kind: 'section', id: section.id }
  const p = section.props
  const set = (patch) => actions.setProps(sel, patch)
  return (
    <>
      <h4>Section</h4>
      <AskAi siteId={siteId} mode="edit" section={section} pageTitle={pageTitle} onApply={actions.replaceSection} />
      <Field label="Background">
        <div className="color-row">
          <input type="color" value={p.background && p.background !== 'primary' ? p.background : '#ffffff'} onChange={(e) => set({ background: e.target.value })} aria-label="Background colour" />
          <code>{p.background === 'primary' ? 'Main colour' : p.background || 'Theme default'}</code>
          {p.background && <button type="button" className="link-btn" onClick={() => set({ background: '' })}>Reset</button>}
        </div>
        <div className="pick-actions"><button type="button" className="link-btn" onClick={() => set({ background: 'primary', color: '#ffffff' })}>Use the main colour</button></div>
      </Field>
      <ColorField label="Text colour" value={p.color || ''} fallback="#111827" onChange={(v) => set({ color: v })} />
      <ImagePicker label="Background photo" value={p.backgroundImage || ''} media={media} uploading={uploading} onUpload={onUpload}
        onPick={(url) => set(url ? { backgroundImage: url, overlay: p.overlay || 40, color: p.color || '#ffffff' } : { backgroundImage: '', overlay: 0 })} />
      {p.backgroundImage && (
        <Field label={`Darken photo: ${p.overlay || 0}%`}>
          <input type="range" min="0" max="80" step="5" value={p.overlay || 0} onChange={(e) => set({ overlay: Number(e.target.value) })} />
        </Field>
      )}
      <SelectField label="Layout" value={p.layout || 'stack'} onChange={(v) => set({ layout: v })}
        options={[['stack', 'Stacked'], ['split', 'Text left, image or video right'], ['splitReverse', 'Image or video left, text right'], ['rail', 'Heading on the left, content on the right'], ['sticky', 'Heading on the left, stays in view'], ['asym', 'Wide column and a narrow one'], ['bleed', 'Pictures edge to edge'], ['indent', 'Set in behind a thin rule']]} />
      {(p.layout === 'split' || p.layout === 'splitReverse') && <p className="muted">The last block in the section goes beside the others. Put an image or video last.</p>}
      <SelectField label="Width" value={p.width || 'normal'} onChange={(v) => set({ width: v })} options={[['normal', 'Normal'], ['narrow', 'Narrow (good for a big statement)']]} />
      <TextField label="Link name (a menu link to #name jumps here)" value={p.anchor || ''} max={40} placeholder={section.type}
        onChange={(v) => set({ anchor: v.toLowerCase().replace(/[^a-z0-9-]/g, '') })} />
      <SelectField label="Spacing" value={p.paddingY || 'l'} onChange={(v) => set({ paddingY: v })}
        options={[['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Extra large']]} />
      <SelectField label="Columns" value={String(p.columns || 1)} onChange={(v) => set({ columns: Number(v) })}
        options={[['1', '1 column'], ['2', '2 columns'], ['3', '3 columns'], ['4', '4 columns']]} />
      {section.blocks.filter((b) => b.type === 'card').length >= 3 && (
        <SelectField label="Card arrangement" value={p.variant || ''} options={SECTION_VARIANTS} onChange={(v) => set({ variant: v })} />
      )}
      <AlignField value={p.align || 'left'} onChange={(v) => set({ align: v })} />
    </>
  )
}

function BlockProps({ block, actions, media, onUpload, uploading }) {
  const sel = { kind: 'block', id: block.id }
  const p = block.props
  const set = (patch) => actions.setProps(sel, patch)
  const imagePicker = (key) => <ImagePicker value={p[key]} media={media} uploading={uploading} onUpload={onUpload} onPick={(url) => set(block.type === 'image' && key === 'src' ? { src: url, creditName: '', creditUrl: '' } : { [key]: url })} />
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
          <SelectField label="Style" value={p.style || 'normal'} onChange={(v) => set({ style: v })}
            options={[['normal', 'Normal'], ['lead', 'Larger intro'], ['kicker', 'Small label (above a heading)'], ['statement', 'Big statement']]} />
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
      {block.type === 'form' && (
        <>
          <TextField label="Button text" value={p.buttonText} max={40} onChange={(v) => set({ buttonText: v })} />
          <label className="pf-check"><input type="checkbox" checked={p.showPhone} onChange={(e) => set({ showPhone: e.target.checked })} /> Ask for a phone number</label>
          <p className="muted">Messages arrive in your email and under Messages on your dashboard. The form works once the site is published.</p>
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
          <SelectField label="Style" value={p.variant || 'soft'} onChange={(v) => set({ variant: v })}
            options={[['soft', 'Soft box'], ['outlined', 'Outlined'], ['plain', 'Plain'], ['numbered', 'Numbered step'], ['accent', 'Filled with main colour']]} />
          {imagePicker('src')}
        </>
      )}
      {block.type === 'navbar' && (
        <>
          <TextField label="Business name" value={p.brand} max={60} onChange={(v) => set({ brand: v })} />
          <RecordList label="Menu links" items={p.links} max={8} addLabel="Add link" blank={{ label: 'Link', href: '#' }}
            fields={[{ key: 'label', placeholder: 'Label' }, { key: 'href', placeholder: 'https://, #section or /page' }]} onChange={(links) => set({ links })} />
          <TextField label="Button text (leave empty for none)" value={p.buttonText} max={40} onChange={(v) => set({ buttonText: v })} />
          <TextField label="Button link" value={p.buttonHref} max={500} onChange={(v) => set({ buttonHref: v })} />
        </>
      )}
      {block.type === 'list' && (
        <>
          <StringList label="Items" items={p.items} onChange={(items) => set({ items })} addLabel="Add item" />
          <SelectField label="Style" value={p.style} onChange={(v) => set({ style: v })} options={[['checks', 'Ticks'], ['bullets', 'Dots']]} />
        </>
      )}
      {block.type === 'quote' && (
        <>
          <AreaField label="Quote" rows={4} value={p.text} max={600} onChange={(v) => set({ text: v })} />
          <TextField label="Who said it" value={p.author} max={80} onChange={(v) => set({ author: v })} />
          <p className="muted">Only add quotes from real customers who agreed to it.</p>
        </>
      )}
      {block.type === 'pricing' && (
        <>
          <TextField label="Name" value={p.name} max={60} onChange={(v) => set({ name: v })} />
          <TextField label="Price" value={p.price} max={40} onChange={(v) => set({ price: v })} />
          <TextField label="Per (optional, e.g. / month)" value={p.period} max={30} onChange={(v) => set({ period: v })} />
          <StringList label="What is included" items={p.features} max={10} onChange={(features) => set({ features })} addLabel="Add line" />
          <TextField label="Button text (empty for none)" value={p.buttonText} max={40} onChange={(v) => set({ buttonText: v })} />
          <TextField label="Button link" value={p.href} max={500} onChange={(v) => set({ href: v })} />
          <label className="pf-check"><input type="checkbox" checked={p.highlight} onChange={(e) => set({ highlight: e.target.checked })} /> Highlight this one</label>
        </>
      )}
      {block.type === 'faq' && (
        <RecordList label="Questions" items={p.items} max={12} addLabel="Add question" blank={{ q: '', a: '' }}
          fields={[{ key: 'q', placeholder: 'Question' }, { key: 'a', placeholder: 'Answer', type: 'area' }]} onChange={(items) => set({ items })} />
      )}
      {block.type === 'rows' && (
        <>
          <RecordList label="Rows" items={p.items} max={24} addLabel="Add row" blank={{ label: '', detail: '', value: '' }}
            fields={[{ key: 'label', placeholder: 'Name (e.g. Haircut, Monday)' }, { key: 'detail', placeholder: 'Detail (optional)' }, { key: 'value', placeholder: 'Value on the right (e.g. KES 500, 8am to 6pm)' }]} onChange={(items) => set({ items })} />
          <SelectField label="Look" value={p.style} onChange={(v) => set({ style: v })} options={[['lines', 'With lines between rows'], ['plain', 'Plain']]} />
        </>
      )}
      {block.type === 'stats' && (
        <RecordList label="Big numbers" items={p.items} max={6} addLabel="Add number" blank={{ value: '', label: '' }}
          fields={[{ key: 'value', placeholder: 'Number or short fact (e.g. 24/7)' }, { key: 'label', placeholder: 'What it means' }]} onChange={(items) => set({ items })} />
      )}
      {block.type === 'video' && (
        <>
          <TextField label="YouTube link" value={p.videoId ? `https://youtu.be/${p.videoId}` : ''} placeholder="Paste a YouTube link" onChange={(v) => set({ videoId: parseYouTubeId(v) })} />
          <p className="muted">{p.videoId ? 'Video found.' : 'Paste a link like https://youtu.be/... or https://www.youtube.com/watch?v=...'}</p>
        </>
      )}
      {block.type === 'social' && (
        <>
          <RecordList label="Links" items={p.links} max={8} addLabel="Add link" blank={{ kind: 'instagram', url: 'https://' }}
            fields={[{ key: 'kind', type: 'select', options: SOCIAL_OPTIONS }, { key: 'url', placeholder: 'https://, mailto: or tel:' }]} onChange={(links) => set({ links })} />
          <p className="muted">WhatsApp: https://wa.me/254700000000. Email: mailto:you@example.com. Phone: tel:+254700000000.</p>
          <AlignField value={p.align} onChange={(v) => set({ align: v })} />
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

export default function Properties({ editor, media, onUpload, uploading, siteId }) {
  const { content, page, selected, selection, actions } = editor
  let body
  if (selection?.kind === 'section' && selected?.section) body = <SectionProps section={selected.section} actions={actions} media={media} onUpload={onUpload} uploading={uploading} siteId={siteId} pageTitle={page.title} />
  else if (selection?.kind === 'block' && selected?.block) body = <BlockProps block={selected.block} actions={actions} media={media} onUpload={onUpload} uploading={uploading} />
  else body = <SiteSettings content={content} page={page} actions={actions} />
  return <aside className="ed-panel r" aria-label="Properties">{body}</aside>
}
