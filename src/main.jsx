import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import './brand.css'
import './widgets.css'
import './preferences.css'
import './theme'
import { notify } from './feedback'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if ((import.meta.env.PROD || import.meta.env.VITE_FIREBASE_VAPID_KEY) && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => console.warn('Modalità offline non disponibile'));
}

// Keep constraint validation, but render its feedback inside the active page.
let invalidField;
document.addEventListener('invalid', event => {
  event.preventDefault();
  if (invalidField) return;
  invalidField = event.target;
  if (typeof invalidField.focus === 'function') invalidField.focus();
  notify(invalidField.title || invalidField.validationMessage);
  setTimeout(() => { invalidField = null; }, 0);
}, true);
