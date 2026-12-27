import { Link } from 'react-router-dom'

// A quiet "See plans" link, shown only next to a message about a plan limit. Never a pop-up, never a nag.
const LIMIT_CODES = new Set(['site_limit', 'page_limit', 'ai_limit', 'storage_limit', 'image_too_large'])
export default function PlansLink({ code }) {
  return LIMIT_CODES.has(code) ? <>{' '}<Link to="/plans" className="plans-link">See plans</Link></> : null
}
