import { blockTypes, sectionDefaults, safeUrl } from '@sitebuilder/schema'
import EditableText from './EditableText.jsx'

const FONT_FALLBACK = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

// Renders one page of a site. Used by the editor canvas (with `edit`) and by publishing (without).
//   edit = { selected: { kind, id } | null, onSelect({ kind, id }), onText(blockId, prop, value), Handle? }
//   Handle is an optional component the editor supplies to show a drag grip on the selected item.
export default function SiteView({ site, pageId, edit }) {
  const page = site.pages.find((p) => p.id === pageId) || site.pages[0]
  const { colors, fonts } = site.theme
  const vars = {
    '--sv-primary': colors.primary,
    '--sv-bg': colors.background,
    '--sv-text': colors.text,
    '--sv-font-heading': `"${fonts.heading}", ${FONT_FALLBACK}`,
    '--sv-font-body': `"${fonts.body}", ${FONT_FALLBACK}`,
  }
  return (
    <div
      className={`sv ${edit ? 'sv-edit' : ''}`}
      style={vars}
      onClick={edit ? () => edit.onSelect({ kind: 'page', id: page.id }) : undefined}
    >
      {page.sections.map((section) => (
        <Section key={section.id} section={section} edit={edit} />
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

function Section({ section, edit }) {
  const p = { ...sectionDefaults, ...section.props }
  const selected = isSel(edit, 'section', section.id)
  const style = {}
  if (p.background) style.background = p.background
  if (p.color) style.color = p.color
  return (
    <section
      className={`sv-section sv-pad-${p.paddingY} sv-align-${p.align} ${selected ? 'sv-selected' : ''}`}
      style={style}
      data-sv-id={section.id}
      onClick={edit ? (e) => { e.stopPropagation(); edit.onSelect({ kind: 'section', id: section.id }) } : undefined}
    >
      {selected && <span className="sv-tag">Section</span>}
      {selected && edit.Handle && <edit.Handle kind="section" id={section.id} label="section" />}
      <div className={`sv-grid sv-cols-${p.columns}`}>
        {section.blocks.map((block) => (
          <Block key={block.id} block={block} edit={edit} />
        ))}
      </div>
    </section>
  )
}

function Block({ block, edit }) {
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
      body = <div className={`sv-align-${p.align}`}>{text('text', 'p', { className: 'sv-text', multiline: true })}</div>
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
        <div className="sv-card">
          {p.src && <img className="sv-image sv-rounded" src={safeUrl(p.src)} alt="" loading="lazy" />}
          {text('title', 'h3', { className: 'sv-card-title' })}
          {text('text', 'p', { className: 'sv-text', multiline: true })}
        </div>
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
