import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { Card } from './Form.jsx'

export default function VerifyEmail() {
  const [params] = useSearchParams()
  const { refresh } = useAuth()
  const [state, setState] = useState('working')
  const ran = useRef(false)

  useEffect(() => {
    if (ran.current) return // the token is single-use, so only call once
    ran.current = true
    api('/auth/verify-email', { method: 'POST', body: { token: params.get('token') || '' } })
      .then(() => {
        setState('ok')
        refresh()
      })
      .catch(() => setState('failed'))
  }, [params, refresh])

  return (
    <Card title="Email verification">
      {state === 'working' && <p>Verifying...</p>}
      {state === 'ok' && <p>Your email is verified. <Link to="/dashboard">Go to your dashboard</Link></p>}
      {state === 'failed' && <p>This link is invalid or has expired. Log in and request a new one from your dashboard.</p>}
    </Card>
  )
}
