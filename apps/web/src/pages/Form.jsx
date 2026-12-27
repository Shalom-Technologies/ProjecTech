import { useState } from 'react'

// Shared layout for the simple auth forms. Real styling comes in the design phase.
export function Card({ title, children }) {
  return (
    <main style={{ fontFamily: 'sans-serif', maxWidth: 380, margin: '64px auto', padding: 24 }}>
      <h1>{title}</h1>
      {children}
    </main>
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

export const field = { display: 'block', width: '100%', padding: 8, margin: '4px 0 12px', boxSizing: 'border-box' }
export const Error = ({ text }) => (text ? <p role="alert" style={{ color: '#b91c1c' }}>{text}</p> : null)
