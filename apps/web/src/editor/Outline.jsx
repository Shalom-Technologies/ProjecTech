import { Fragment } from 'react'
import { ArrowUp, ArrowDown, Copy, Trash2, Plus, FileText } from 'lucide-react'
import { blockTypes, sectionPresets } from '@sitebuilder/schema'
import { LibraryItem } from './DragHandle.jsx'
import AskAi from './AskAi.jsx'

function Row({ depth, label, selected, onClick, actions, sel }) {
  return (
    <div className={`ol-row ${selected ? 'on' : ''}`} style={{ paddingLeft: 8 + depth * 16 }}>
      <button className="ol-label" onClick={onClick}>{label}</button>
      {selected && (
        <span className="ol-tools">
          <button aria-label="Move up" disabled={!actions.canMove(-1)} onClick={() => actions.move(-1, sel)}><ArrowUp size={14} /></button>
          <button aria-label="Move down" disabled={!actions.canMove(1)} onClick={() => actions.move(1, sel)}><ArrowDown size={14} /></button>
          <button aria-label="Duplicate" onClick={() => actions.duplicate(sel)}><Copy size={14} /></button>
          <button aria-label="Delete" onClick={() => actions.remove(sel)}><Trash2 size={14} /></button>
        </span>
      )}
    </div>
  )
}

const preview = (b) => {
  const t = b.props.text || b.props.title || ''
  return `${blockTypes[b.type].label}${t ? ': ' + t.slice(0, 22) : ''}`
}

export default function Outline({ editor, limits, siteId }) {
  const { content, page, selection, actions } = editor
  const atPageLimit = limits && content.pages.length >= limits.pages
  const isSel = (kind, id) => selection?.kind === kind && selection.id === id
  return (
    <aside className="ed-panel" aria-label="Page structure">
      <h4>Pages</h4>
      <div className="ol-pages">
        {content.pages.map((p) => (
          <div key={p.id} className={`ol-row ${p.id === page.id ? 'on' : ''}`}>
            <button className="ol-label" onClick={() => { actions.setPageId(p.id); actions.select({ kind: 'page', id: p.id }) }}><FileText size={14} /> {p.title}</button>
            {p.id === page.id && content.pages.length > 1 && (
              <span className="ol-tools"><button aria-label={`Delete page ${p.title}`} onClick={() => window.confirm(`Delete the page "${p.title}"?`) && actions.removePage(p.id)}><Trash2 size={14} /></button></span>
            )}
          </div>
        ))}
        <button className="btn btn-sm" disabled={atPageLimit} onClick={actions.addPage} title={atPageLimit ? 'Your plan\u2019s page limit is reached' : ''}><Plus size={14} /> Add page</button>
        {atPageLimit && <small className="muted">Your plan allows {limits.pages} page{limits.pages === 1 ? '' : 's'}. Upgrading will be available soon.</small>}
      </div>

      <h4>On this page</h4>
      <div className="ol-tree">
        {page.sections.map((s) => (
          <div key={s.id}>
            <Row depth={0} label={(sectionPresets[s.type]?.label || 'Section')} selected={isSel('section', s.id)}
              onClick={() => actions.select({ kind: 'section', id: s.id })} actions={actions} sel={{ kind: 'section', id: s.id }} />
            {s.blocks.map((b) => (
              <Row key={b.id} depth={1} label={preview(b)} selected={isSel('block', b.id)}
                onClick={() => actions.select({ kind: 'block', id: b.id })} actions={actions} sel={{ kind: 'block', id: b.id }} />
            ))}
          </div>
        ))}
        {page.sections.length === 0 && <p className="muted">Nothing here yet.</p>}
      </div>

      <details className="ol-add" open>
        <summary><Plus size={14} /> Add section</summary>
        <AskAi siteId={siteId} mode="new" pageTitle={page.title} onApply={actions.insertSectionObject} />
        <div>
          {[...new Set(Object.values(sectionPresets).map((p) => p.group))].map((group) => (
            <Fragment key={group}>
              <span className="ol-group">{group}</span>
              {Object.entries(sectionPresets).filter(([, p]) => p.group === group).map(([type, p]) => (
                <LibraryItem key={type} kind="section" type={type} label={p.label} onAdd={() => actions.addSection(type)} />
              ))}
            </Fragment>
          ))}
        </div>
        <small className="muted">Click to add, or drag onto the page.</small>
      </details>
      <details className="ol-add" open>
        <summary><Plus size={14} /> Add block</summary>
        <div>{Object.entries(blockTypes).map(([type, b]) => <LibraryItem key={type} kind="block" type={type} label={b.label} onAdd={() => actions.addBlock(type)} />)}</div>
        <small className="muted">Click to add to the selected section, or drag onto the page.</small>
      </details>
    </aside>
  )
}
