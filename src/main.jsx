import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'
import './auth.css'
import './auth-panels.css'
import './admin-review.css'
import './nav-buttons.css'
import './responsive.css'
import './brand.css'
import './login-mascot-layout.css'
import './user-mascot.css'
import './form-select.css'

createRoot(document.getElementById('root')).render(
  <StrictMode><App /></StrictMode>,
)
