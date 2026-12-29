import { createRoot } from 'react-dom/client'
// The two fonts every public page uses. Others load only on the screens that need them.
import '@fontsource-variable/familjen-grotesk'
import '@fontsource-variable/wix-madefor-text'
import './styles/global.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(<App />)
