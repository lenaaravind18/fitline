// Log in with LinkedIn. Brings in your name, email and photo; everything it returns stays on this device.
import { useEffect, useState } from 'react'
import { getAccount, logInWithLinkedIn } from './account'
import { setPhoto } from './avatars'

const BACK = 'fitline.li.back'
const INTENT = 'fitline.li.intent'
const MSG = 'fitline.li.msg'
const GUEST = 'fitline.guest'

let enabled: Promise<boolean> | null = null
/** True once LinkedIn keys are set up in Vercel. Asked once per visit. */
export function useLinkedInEnabled() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    enabled ??= fetch('/api/linkedin?action=status').then((r) => (r.ok ? r.json() : { enabled: false })).then((j) => Boolean(j.enabled)).catch(() => false)
    let live = true
    enabled.then((v) => { if (live) setOn(v) })
    return () => { live = false }
  }, [])
  return on
}

/** Leaves for LinkedIn. 'login' signs you in; 'photo' only brings in your picture. */
export function startLinkedIn(intent: 'login' | 'photo' = 'login') {
  try {
    sessionStorage.setItem(BACK, location.hash || '#/')
    sessionStorage.setItem(INTENT, intent)
  } catch { /* ignore */ }
  location.href = '/api/linkedin?action=start'
}

/** Shrinks LinkedIn's picture to the same 320px square the photo picker makes. */
async function toPhoto(dataUrl: string) {
  const img = await new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = dataUrl })
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  const c = document.createElement('canvas')
  c.width = c.height = 320
  c.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 320, 320)
  return c.toDataURL('image/jpeg', 0.86)
}

const hasProfile = () => { try { return Boolean(localStorage.getItem('fitline.profile')) } catch { return false } }

/**
 * Runs once at start-up, before the app draws. When LinkedIn has just sent the person back (?li=…),
 * fetch their details once, keep the photo, sign them in if they came to log in, and open the right screen.
 */
export async function finishLinkedIn() {
  const flag = new URLSearchParams(location.search).get('li')
  if (!flag) return
  let backTo = '#/'
  let intent = 'login'
  try {
    backTo = sessionStorage.getItem(BACK) || '#/'
    intent = sessionStorage.getItem(INTENT) || 'login'
    sessionStorage.removeItem(BACK)
    sessionStorage.removeItem(INTENT)
  } catch { /* ignore */ }
  if (!/^#\/[\w/-]*$/.test(backTo)) backTo = '#/'
  const go = (hash: string) => history.replaceState(null, '', '/' + hash)
  const say = (m: string) => { try { sessionStorage.setItem(MSG, m) } catch { /* ignore */ } }
  go(backTo)
  if (flag === 'cancel') return
  if (flag !== '1') return say(flag === 'off' ? 'LinkedIn log-in isn’t set up yet.' : 'LinkedIn didn’t let us in. Try again.')
  try {
    const r = await fetch('/api/linkedin?action=me', { credentials: 'same-origin' })
    if (!r.ok) return say('LinkedIn didn’t send your details. Try again.')
    const me = (await r.json()) as { name?: string; email?: string; photo?: string }
    const photo = me.photo ? await toPhoto(me.photo).catch(() => '') : ''

    if (intent === 'photo') {
      if (photo) setPhoto(photo)
      return say(photo ? 'Your LinkedIn photo is in.' : 'Your LinkedIn profile has no public photo.')
    }

    const result = await logInWithLinkedIn(me.name || '', me.email || '')
    if (result === 'no-email') return say('LinkedIn didn’t share a confirmed email, so we couldn’t log you in. Use email instead.')
    if (result === 'other-account') {
      const a = getAccount().account
      return say(`This device has an account for ${a?.email}. Log in with it, or use Forgot password to start over.`)
    }
    if (photo) setPhoto(photo)
    try { sessionStorage.removeItem(GUEST) } catch { /* ignore */ }
    go(result === 'ok' && hasProfile() ? '#/' : '#/welcome')
  } catch {
    say('LinkedIn didn’t send your details. Try again.')
  }
}

/** The one-line result of the last LinkedIn trip, shown once. */
let msgCache: string | null = null
export function useLinkedInMessage() {
  if (msgCache === null) { try { msgCache = sessionStorage.getItem(MSG) || ''; sessionStorage.removeItem(MSG) } catch { msgCache = '' } }
  return msgCache
}
