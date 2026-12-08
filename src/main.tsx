import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { setupNative } from './lib/native'
import { startAutoUpdate } from './lib/update'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Installable app: register the service worker in production builds when served from the web.
// The Android app loads the live site too, so it gets the same offline cache; only a copy running
// from the APK's own files (localhost) skips it.
if (import.meta.env.PROD && 'serviceWorker' in navigator && location.hostname !== 'localhost') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}

setupNative(document.documentElement.classList.contains('light') ? 'light' : 'dark')
startAutoUpdate()
