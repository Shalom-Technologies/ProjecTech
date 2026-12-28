import { Link } from 'react-router-dom'

export default function Logo({ to = '/' }) {
  return (
    <Link to={to} className="logo" aria-label="ProjecTech home">
      <span className="logo-mark" />
      <span className="logo-word">ProjecTech</span>
    </Link>
  )
}
