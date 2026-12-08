import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { finishLinkedIn } from './lib/linkedin'
import { setupNative } from './lib/native'
import { startAutoUpdate } from './lib/update'

const render = () => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
// Back from LinkedIn sign-in: take in the photo and details first, so the screen opens with them.
if (new URLSearchParams(location.search).has('li')) finishLinkedIn().finally(render)
else render()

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
