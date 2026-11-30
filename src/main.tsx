import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@xyflow/react/style.css'
import './index.css'
import { App } from './App'
import { catalog } from './catalog'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App catalog={catalog} />
  </StrictMode>,
)
