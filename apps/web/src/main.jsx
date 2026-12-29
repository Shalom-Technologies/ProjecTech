import { createRoot } from 'react-dom/client'
import '@fontsource-variable/roboto'
import '@fontsource/kalam/400.css'
import '@fontsource/kalam/700.css'
// Fonts available to sites built in the editor.
import '@fontsource-variable/inter'
import '@fontsource-variable/montserrat'
import '@fontsource-variable/playfair-display'
import '@fontsource-variable/lora'
import '@fontsource-variable/dm-sans'
import '@fontsource/poppins/400.css'
import '@fontsource/poppins/600.css'
import '@fontsource/poppins/700.css'
import '@fontsource-variable/familjen-grotesk'
import '@fontsource-variable/wix-madefor-text'
import './styles/global.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(<App />)
