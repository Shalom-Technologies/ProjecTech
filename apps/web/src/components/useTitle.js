import { useEffect } from 'react'

// Sets the browser tab title for a public page.
export default function useTitle(title) {
  useEffect(() => { document.title = title ? `${title} | ProjecTech` : 'ProjecTech' }, [title])
}
