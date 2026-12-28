import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import { Card, useSubmit, Error } from './Form.jsx'

export default function ForgotPassword() {
  const [sent, setSent] = useState(false)
  const { error, busy, submit } = useSubmit(async (f) => {
    await api('/auth/forgot-password', { method: 'POST', body: f })
    setSent(true)
  })
  return (
    <Card title="Reset your password">
      {sent ? (
        <p>If an account exists for that email, we have sent a reset link. It works for 1 hour.</p>
      ) : (
        <form onSubmit={submit}>
          <label className="field">Email<input name="email" type="email" required className="input" /></label>
          <Error text={error} />
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>Send reset link</button>
        </form>
      )}
      <p><Link to="/login">Back to log in</Link></p>
    </Card>
  )
}
