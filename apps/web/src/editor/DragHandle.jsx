import { useDraggable } from '@dnd-kit/core'
import { GripVertical } from 'lucide-react'

// The grip shown on the selected section or block. Grab it to move the item.
export default function DragHandle({ kind, id, label }) {
  const { attributes, listeners, setNodeRef } = useDraggable({ id: `${kind}:${id}`, data: { from: 'canvas', kind, id, label } })
  return (
    <button
      ref={setNodeRef}
      type="button"
      className="sv-handle"
      aria-label={`Move ${label}`}
      title="Drag to move"
      onClick={(e) => e.stopPropagation()}
      {...attributes}
      {...listeners}
    >
      <GripVertical size={14} />
    </button>
  )
}

// A draggable "Add ..." button in the left panel. Clicking still adds the item at the default spot.
export function LibraryItem({ kind, type, label, onAdd }) {
  const { attributes, listeners, setNodeRef } = useDraggable({ id: `lib:${kind}:${type}`, data: { from: 'library', kind, type, label } })
  return (
    <button ref={setNodeRef} type="button" className="lib-item" onClick={onAdd} {...attributes} {...listeners}>
      {label}
    </button>
  )
}
