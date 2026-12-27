import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { Card, useSubmit, field, Error } from './Form.jsx'

export default function Signup() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const { error, busy, submit } = useSubmit(async (f) => {
    await signup(f)
    navigate('/dashboard')
  })
  return (
    <Card title="Create your account">
      <form onSubmit={submit}>
        <label>Name<input name="name" required style={field} autoComplete="name" /></label>
        <label>Email<input name="email" type="email" required style={field} autoComplete="email" /></label>
        <label>Password (8+ characters)<input name="password" type="password" required minLength={8} style={field} autoComplete="new-password" /></label>
        <Error text={error} />
        <button disabled={busy}>{busy ? 'Creating...' : 'Sign up'}</button>
      </form>
      <p>Already have an account? <Link to="/login">Log in</Link></p>
    </Card>
  )
}
