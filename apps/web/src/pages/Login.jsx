import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { Card, useSubmit, field, Error } from './Form.jsx'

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
        <label>Email<input name="email" type="email" required style={field} autoComplete="email" /></label>
        <label>Password<input name="password" type="password" required style={field} autoComplete="current-password" /></label>
        <Error text={error} />
        <button disabled={busy}>{busy ? 'Logging in...' : 'Log in'}</button>
      </form>
      <p><Link to="/forgot-password">Forgot your password?</Link></p>
      <p>New here? <Link to="/signup">Create an account</Link></p>
    </Card>
  )
}
