import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { Card, useSubmit, Error } from './Form.jsx'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const { error, busy, submit } = useSubmit(async (f) => {
    await login(f)
    navigate('/dashboard')
  })
  return (
    <Card title="Log in">
      <form onSubmit={submit}>
        <label className="field">Email<input name="email" type="email" required className="input" autoComplete="email" /></label>
        <label className="field">Password<input name="password" type="password" required className="input" autoComplete="current-password" /></label>
        <Error text={error} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Logging in...' : 'Log in'}</button>
      </form>
      <p><Link to="/forgot-password">Forgot your password?</Link></p>
      <p>New here? <Link to="/signup">Create an account</Link></p>
    </Card>
  )
}
