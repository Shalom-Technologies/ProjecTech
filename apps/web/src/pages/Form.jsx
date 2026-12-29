import { useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import PublicLayout from '../components/PublicLayout.jsx'

// Shared layout for the sign-in pages: the public header and footer, with a narrow form column.
export function Card({ title, children }) {
  return (
    <PublicLayout>
      <main className="pt-narrow">
        <h1>{title}</h1>
        {children}
      </main>
    </PublicLayout>
  )
}

export function useSubmit(action) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await action(Object.fromEntries(new FormData(e.target)))
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }
  return { error, busy, submit }
}

export const Error = ({ text }) => (text ? <p role="alert" className="alert alert-error"><TriangleAlert size={20} strokeWidth={1.75} aria-hidden="true" />{text}</p> : null)
