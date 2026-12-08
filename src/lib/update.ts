// Auto-update: the web app, the installed (home screen) app and the Android app all pick up a new
// deploy by themselves. Each build writes version.json; the app compares it with the build it is
// running and reloads at a quiet moment: when it comes back to the screen, or on the next tab
// change. Saved data lives in localStorage and IndexedDB, so a reload loses nothing.

declare const __BUILD_ID__: string

const CHECK_EVERY = 5 * 60 * 1000
let pending = false

async function latestBuild(): Promise<string | null> {
  try {
    const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok) return null
    return ((await r.json()) as { build?: string }).build || null
  } catch {
    return null // offline: keep running what we have
  }
}

async function check() {
  if (pending) return
  const latest = await latestBuild()
  if (!latest || latest === __BUILD_ID__) return
  pending = true
  // Let the service worker fetch the new files too, so the reload gets them.
  await navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {})
  if (document.visibilityState === 'hidden') reloadNow()
}

function reloadNow() {
  // Typing in a field or an open dialog? Wait for the next quiet moment instead.
  const el = document.activeElement
  if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return
  if (document.querySelector('[aria-modal="true"]')) return
  location.reload()
}

export function startAutoUpdate() {
  if (!import.meta.env.PROD) return
  check()
  setInterval(check, CHECK_EVERY)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    if (pending) reloadNow()
    else check()
  })
  // A tab change is a natural break: apply a waiting update then.
  window.addEventListener('hashchange', () => { if (pending) reloadNow() })
}
