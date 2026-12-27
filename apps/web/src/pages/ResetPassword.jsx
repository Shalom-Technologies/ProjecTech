import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import { Card, useSubmit, field, Error } from './Form.jsx'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const [done, setDone] = useState(false)
  const { error, busy, submit } = useSubmit(async (f) => {
    await api('/auth/reset-password', { method: 'POST', body: { token: params.get('token') || '', password: f.password } })
    setDone(true)
  })
  return (
    <Card title="Choose a new password">
      {done ? (
        <p>Password updated. <Link to="/login">Log in</Link></p>
      ) : (
        <form onSubmit={submit}>
          <label>New password (8+ characters)<input name="password" type="password" required minLength={8} style={field} autoComplete="new-password" /></label>
          <Error text={error} />
          <button disabled={busy}>Update password</button>
        </form>
      )}
    </Card>
  )
}
