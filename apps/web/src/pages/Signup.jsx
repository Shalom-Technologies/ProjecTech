import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { Card, useSubmit, Error } from './Form.jsx'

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
        <label className="field">Name<input name="name" required className="input" autoComplete="name" /></label>
        <label className="field">Email<input name="email" type="email" required className="input" autoComplete="email" /></label>
        <label className="field">Password (8+ characters)<input name="password" type="password" required minLength={8} className="input" autoComplete="new-password" /></label>
        <Error text={error} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Creating...' : 'Sign up'}</button>
      </form>
      <p className="muted">By signing up you agree to our <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link>.</p>
      <p>Already have an account? <Link to="/login">Log in</Link></p>
    </Card>
  )
}
