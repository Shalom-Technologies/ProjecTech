import { useState } from 'react'
import Logo from '../components/Logo.jsx'
import '../styles/auth.css'

// Shared layout for the auth pages: navy panel on the left, form on the right.
export function Card({ title, children }) {
  return (
    <div className="auth">
      <aside className="auth-side">
        <Logo />
        <div>
          <h2>Your business, online.</h2>
          <p>Describe what you do, tweak it with drag and drop, and publish. It takes minutes.</p>
        </div>
        <small>&copy; ProjecTech</small>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-logo-mobile"><Logo /></div>
          <h1>{title}</h1>
          {children}
        </div>
      </main>
    </div>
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

export const Error = ({ text }) => (text ? <p role="alert" className="alert alert-error">{text}</p> : null)
