import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { Card } from './Form.jsx'

export default function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [msg, setMsg] = useState('')

  const resend = async () => {
    try {
      await api('/auth/resend-verification', { method: 'POST' })
      setMsg('Verification email sent.')
    } catch (e) {
      setMsg(e.message)
    }
  }

  return (
    <Card title={`Hi, ${user.name}`}>
      <p>{user.email}</p>
      {!user.emailVerified && (
        <p>
          Your email isn't verified yet. <button onClick={resend}>Resend verification email</button> {msg}
        </p>
      )}
      <p>Your sites will appear here.</p>
      <button onClick={async () => { await logout(); navigate('/login') }}>Log out</button>
    </Card>
  )
}
