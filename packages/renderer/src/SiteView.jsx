import { blockTypes, sectionDefaults, safeUrl, fontStack, contrast } from '@sitebuilder/schema'
import EditableText from './EditableText.jsx'

const SOCIAL_LABEL = { whatsapp: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook', x: 'X', tiktok: 'TikTok', linkedin: 'LinkedIn', youtube: 'YouTube', email: 'Email', phone: 'Call' }

// A URL placed inside CSS url("...") must not be able to close the quotes or the bracket.
const cssUrl = (u) => `url("${encodeURI(safeUrl(u)).replace(/["()\\]/g, (c) => '%' + c.charCodeAt(0).toString(16))}")`

// Renders one page of a site. Used by the editor canvas (with `edit`) and by publishing (without).
//   edit = { selected: { kind, id } | null, onSelect({ kind, id }), onText(blockId, prop, value), Handle? }
//   Handle is an optional component the editor supplies to show a drag grip on the selected item.
export default function SiteView({ site, pageId, edit }) {
  const page = site.pages.find((p) => p.id === pageId) || site.pages[0]
  const { colors, fonts } = site.theme
  const vars = {
    '--sv-primary': colors.primary,
    // Text on top of the main colour: white or near-black, whichever is easier to read.
    '--sv-on-primary': contrast(colors.primary, '#ffffff') >= contrast(colors.primary, '#111827') ? '#ffffff' : '#111827',
    '--sv-bg': colors.background,
    '--sv-text': colors.text,
    '--sv-font-heading': fontStack(fonts.heading),
    '--sv-font-body': fontStack(fonts.body),
  }
  // Each section can be linked to as #anchor. Its own anchor if set, else its type; duplicates are skipped.
  const seen = new Set()
  const anchors = page.sections.map((s) => {
    const a = s.props?.anchor || s.type
    if (!/^[a-z0-9-]{1,40}$/.test(a) || seen.has(a)) return undefined
    seen.add(a)
    return a
  })
  return (
    <div
      className={`sv ${edit ? 'sv-edit' : ''}`}
      style={vars}
      onClick={edit ? () => edit.onSelect({ kind: 'page', id: page.id }) : undefined}
    >
      {page.sections.map((section, i) => (
        <Section key={section.id} section={section} edit={edit} anchor={anchors[i]} />
      ))}
      {edit && page.sections.length === 0 && (
        <div className="sv-empty">This page is empty. Add a section from the left panel.</div>
      )}
    </div>
  )
}

// Drag the bar at the bottom of a spacer to change its height.
function Resizer({ height, onChange }) {
  const onDown = (e) => {
    e.stopPropagation()
    e.preventDefault()
    const startY = e.clientY
    const start = height
    const move = (ev) => onChange(Math.max(8, Math.min(240, Math.round((start + ev.clientY - startY) / 4) * 4)))
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  return <div className="sv-resize" role="separator" aria-label="Drag to change height" onPointerDown={onDown} onClick={(e) => e.stopPropagation()} />
}

const isSel = (edit, kind, id) => edit?.selected?.kind === kind && edit.selected.id === id

function Section({ section, edit, anchor }) {
  const p = { ...sectionDefaults, ...section.props }
  const selected = isSel(edit, 'section', section.id)
  const style = {}
  if (p.background === 'primary') style.background = 'var(--sv-primary)'
  else if (p.background) style.background = p.background
  if (p.color) style.color = p.color
  if (p.background === 'primary') style.color = 'var(--sv-on-primary)'
  if (p.backgroundImage) {
    const shade = p.overlay > 0 ? `linear-gradient(rgba(0,0,0,${p.overlay / 100}), rgba(0,0,0,${p.overlay / 100})), ` : ''
    style.backgroundImage = `${shade}${cssUrl(p.backgroundImage)}`
    style.backgroundSize = 'cover'
    style.backgroundPosition = 'center'
  }
  // Side-by-side layout needs a picture or video to put beside the text. On a published page without one,
  // fall back to a plain stack so there is no empty gap. The editor always shows the slot.
  const media = section.blocks[section.blocks.length - 1]
  const split = (p.layout === 'split' || p.layout === 'splitReverse') && section.blocks.length >= 2 && ['image', 'video'].includes(media.type) && (edit || media.props.src || media.props.videoId)
  const cards = section.blocks.filter((b) => b.type === 'card')
  return (
    <section
      data-bg={p.background === 'primary' ? 'primary' : undefined}
      className={`sv-section sv-pad-${p.paddingY} sv-align-${p.align} ${p.width === 'narrow' ? 'sv-narrow' : ''} ${selected ? 'sv-selected' : ''}`}
      style={style}
      id={anchor}
      data-sv-id={section.id}
      onClick={edit ? (e) => { e.stopPropagation(); edit.onSelect({ kind: 'section', id: section.id }) } : undefined}
    >
      {selected && <span className="sv-tag">Section</span>}
      {selected && edit.Handle && <edit.Handle kind="section" id={section.id} label="section" />}
      {split ? (
        <div className={`sv-grid sv-split ${p.layout === 'splitReverse' ? 'sv-split-rev' : ''}`}>
          <div className="sv-split-main">
            {section.blocks.slice(0, -1).map((block) => <Block key={block.id} block={block} edit={edit} />)}
          </div>
          <div className="sv-split-side"><Block block={media} edit={edit} /></div>
        </div>
      ) : (
        <div className={`sv-grid sv-cols-${p.columns}`}>
          {section.blocks.map((block) => (
            <Block key={block.id} block={block} edit={edit} number={block.type === 'card' ? cards.indexOf(block) + 1 : 0} />
          ))}
        </div>
      )}
    </section>
  )
}

function Block({ block, edit, number = 0 }) {
  const def = blockTypes[block.type]
  if (!def) return null
  const selected = isSel(edit, 'block', block.id)
  const text = (prop, Tag, props = {}) => (
    <EditableText
      as={Tag}
      value={block.props[prop] ?? ''}
      edit={!!edit}
      multiline={props.multiline}
      className={props.className}
      onChange={(v) => edit.onText(block.id, prop, v)}
    />
  )
  const p = block.props
  let body = null
  switch (block.type) {
    case 'heading': {
      const Tag = `h${p.level}`
      body = <div className={`sv-align-${p.align}`}>{text('text', Tag, { className: 'sv-heading' })}</div>
      break
    }
    case 'text':
      body = <div className={`sv-align-${p.align}`}>{text('text', 'p', { className: `sv-text sv-text-${p.style || 'normal'}`, multiline: true })}</div>
      break
    case 'image':
      body = p.src ? (
        <img className={`sv-image ${p.rounded ? 'sv-rounded' : ''}`} src={safeUrl(p.src)} alt={p.alt} loading="lazy" />
      ) : edit ? (
        <div className={`sv-image-empty ${p.rounded ? 'sv-rounded' : ''}`}>Choose an image</div>
      ) : null
      break
    case 'button':
      body = (
        <div className={`sv-align-${p.align}`}>
          <a
            className={`sv-button sv-button-${p.variant}`}
            href={edit ? undefined : safeUrl(p.href)}
            onClick={edit ? (e) => e.preventDefault() : undefined}
          >
            {text('text', 'span')}
          </a>
        </div>
      )
      break
    case 'card':
      body = (
        <div className={`sv-card sv-card-${p.variant || 'soft'}`}>
          {p.variant === 'numbered' && <span className="sv-card-num">{String(number || 1).padStart(2, '0')}</span>}
          {p.src && <img className="sv-image sv-rounded" src={safeUrl(p.src)} alt="" loading="lazy" />}
          {text('title', 'h3', { className: 'sv-card-title' })}
          {text('text', 'p', { className: 'sv-text', multiline: true })}
        </div>
      )
      break
    case 'navbar':
      body = (
        <nav className="sv-nav">
          {text('brand', 'strong', { className: 'sv-brand' })}
          <div className="sv-nav-links">
            {p.links.map((l, i) => (
              <a key={i} href={edit ? undefined : safeUrl(l.href)} onClick={edit ? (e) => e.preventDefault() : undefined}>{l.label}</a>
            ))}
            {p.buttonText && (
              <a className="sv-button sv-button-solid sv-button-sm" href={edit ? undefined : safeUrl(p.buttonHref)} onClick={edit ? (e) => e.preventDefault() : undefined}>{p.buttonText}</a>
            )}
          </div>
        </nav>
      )
      break
    case 'list':
      body = (
        <ul className={`sv-list sv-list-${p.style}`}>
          {p.items.map((it, i) => <li key={i}>{it}</li>)}
        </ul>
      )
      break
    case 'quote':
      body = (
        <figure className="sv-quote">
          {text('text', 'blockquote', { multiline: true })}
          {text('author', 'figcaption')}
        </figure>
      )
      break
    case 'pricing':
      body = (
        <div className={`sv-price ${p.highlight ? 'sv-price-hot' : ''}`}>
          {text('name', 'h3', { className: 'sv-price-name' })}
          <div className="sv-price-amount">{text('price', 'span', { className: 'sv-price-value' })}{(p.period || edit) && text('period', 'small')}</div>
          <ul className="sv-list sv-list-checks">{p.features.map((f, i) => <li key={i}>{f}</li>)}</ul>
          {p.buttonText && (
            <a className={`sv-button ${p.highlight ? 'sv-button-solid' : 'sv-button-outline'}`} href={edit ? undefined : safeUrl(p.href)} onClick={edit ? (e) => e.preventDefault() : undefined}>{p.buttonText}</a>
          )}
        </div>
      )
      break
    case 'faq':
      body = (
        <div className="sv-faq">
          {p.items.map((it, i) => (
            <details key={i}><summary>{it.q}</summary><p>{it.a}</p></details>
          ))}
        </div>
      )
      break
    case 'video':
      body = p.videoId ? (
        <div className="sv-video">
          <iframe src={`https://www.youtube-nocookie.com/embed/${p.videoId}`} title="Video" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture" allowFullScreen />
          {edit && <div className="sv-video-shield" />}
        </div>
      ) : edit ? (
        <div className="sv-image-empty">Paste a YouTube link in the settings panel</div>
      ) : null
      break
    case 'social':
      body = (
        <div className={`sv-social sv-align-${p.align}`}>
          {p.links.map((l, i) => (
            <a key={i} href={edit ? undefined : safeUrl(l.url)} onClick={edit ? (e) => e.preventDefault() : undefined} rel="noopener noreferrer" target={edit ? undefined : '_blank'}>{SOCIAL_LABEL[l.kind]}</a>
          ))}
        </div>
      )
      break
    case 'form':
      // Published: a plain HTML form posted back to this same site (the page has no scripts). In the editor it is a preview.
      body = (
        <form className="sv-form" method="post" action="/_form" onSubmit={edit ? (e) => e.preventDefault() : undefined}>
          <input type="hidden" name="f" value={block.id} />
          <div className="sv-hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label></div>
          <label>Your name<input type="text" name="name" required maxLength={100} autoComplete="name" disabled={!!edit} /></label>
          <label>Email<input type="email" name="email" required maxLength={200} autoComplete="email" disabled={!!edit} /></label>
          {p.showPhone && <label>Phone (optional)<input type="tel" name="phone" maxLength={40} autoComplete="tel" disabled={!!edit} /></label>}
          <label>Message<textarea name="message" required maxLength={2000} rows={5} disabled={!!edit} /></label>
          <button type="submit" className="sv-button sv-button-solid" disabled={!!edit}>{p.buttonText}</button>
        </form>
      )
      break
    case 'spacer':
      body = (
        <div className="sv-spacer" style={{ height: p.height }}>
          {edit && selected && <Resizer height={p.height} onChange={(h) => edit.onText(block.id, 'height', h)} />}
        </div>
      )
      break
    case 'divider':
      body = <hr className="sv-divider" />
      break
    default:
      return null
  }
  if (!edit) return <div className={`sv-block sv-b-${block.type}`}>{body}</div>
  return (
    <div
      className={`sv-block sv-b-${block.type} ${selected ? 'sv-selected' : ''}`}
      data-sv-id={block.id}
      onClick={(e) => { e.stopPropagation(); edit.onSelect({ kind: 'block', id: block.id }) }}
    >
      {selected && <span className="sv-tag" contentEditable={false}>{def.label}</span>}
      {selected && edit.Handle && <edit.Handle kind="block" id={block.id} label={def.label.toLowerCase()} />}
      {body}
    </div>
  )
}
