import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/literata/wght.css'
import '@fontsource-variable/literata/wght-italic.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import './index.css'
import App from './App.jsx'
import Music from './components/Music.jsx'
import Theme from './components/Theme.jsx'
import Help from './components/Help.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <div className="corner-controls">
      <Music />
      <Theme />
      <Help />
    </div>
  </StrictMode>,
)
