import { useSyncExternalStore } from 'react'

const PHONE = '(max-width: 767px)'

function subscribe(query: string) {
  return (cb: () => void) => {
    const m = window.matchMedia(query)
    m.addEventListener('change', cb)
    return () => m.removeEventListener('change', cb)
  }
}

const subscribePhone = subscribe(PHONE)

/** True below the md breakpoint, and it updates when the window is resized or rotated. */
export function useIsPhone() {
  return useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches, () => false)
}

const subs = new Map<string, (cb: () => void) => () => void>()

/** Live result of any media query. */
export function useMedia(query: string) {
  if (!subs.has(query)) subs.set(query, subscribe(query))
  return useSyncExternalStore(subs.get(query)!, () => window.matchMedia(query).matches, () => false)
}

/** True when running as an installed app (home screen PWA or the Android app). */
export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || 'Capacitor' in window || (navigator as Navigator & { standalone?: boolean }).standalone === true
}
