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
import './typography.css'
import './admin-notifications.css'
import './admin-v2.css'
import './notification-bell.css'
import './lnt-feedback.css'
import './saving-page.css'
import './ona-training-form.css'

createRoot(document.getElementById('root')).render(
  <StrictMode><App /></StrictMode>,
)
