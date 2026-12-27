import { useEffect, useRef, useState } from 'react'

// Text that is plain in a published site and typeable in the editor.
// While editing, the browser owns the text, so React must not re-render it under the caret.
export default function EditableText({ as: Tag = 'span', value, edit, onChange, multiline = false, className, style }) {
  const ref = useRef(null)
  const [initial] = useState(value)

  // Show changes made elsewhere (properties panel, undo and redo). While typing here the DOM already
  // matches `value`, so nothing is rewritten and the caret stays put.
  useEffect(() => {
    const el = ref.current
    if (el && el.innerText.replace(/\n$/, '') !== value) el.innerText = value
  }, [value])

  if (!edit) return <Tag className={className} style={style}>{value}</Tag>

  return (
    <Tag
      ref={ref}
      className={className}
      style={style}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      data-placeholder="Type here"
      onInput={(e) => onChange(e.currentTarget.innerText.replace(/\n$/, ''))}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !multiline) {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
      onPaste={(e) => {
        // Paste as plain text so no formatting or markup sneaks in.
        e.preventDefault()
        const text = e.clipboardData.getData('text/plain')
        document.execCommand('insertText', false, multiline ? text : text.replace(/\s*\n\s*/g, ' '))
      }}
    >
      {initial}
    </Tag>
  )
}
