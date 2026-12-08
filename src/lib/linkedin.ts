// Sign in with LinkedIn, only to bring in your name, email and photo. Everything it returns stays on this device.
import { useEffect, useState } from 'react'
import { setPhoto } from './avatars'

const BACK = 'fitline.li.back'
const ME = 'fitline.li.me'
const MSG = 'fitline.li.msg'

export interface LinkedInMe { name: string; email: string }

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

/** Leaves for LinkedIn; comes back to the same screen. */
export function startLinkedIn() {
  try { sessionStorage.setItem(BACK, location.hash || '#/') } catch { /* ignore */ }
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

/**
 * Run once at start-up. When LinkedIn has just sent the person back (?li=…), fetch their details once,
 * keep the photo, leave name and email for Sign up to fill in, and return to the screen they started from.
 */
export async function finishLinkedIn() {
  const flag = new URLSearchParams(location.search).get('li')
  if (!flag) return
  let backTo = '#/'
  try { backTo = sessionStorage.getItem(BACK) || '#/'; sessionStorage.removeItem(BACK) } catch { /* ignore */ }
  if (!/^#\/[\w/-]*$/.test(backTo)) backTo = '#/'
  history.replaceState(null, '', '/' + backTo)
  const say = (m: string) => { try { sessionStorage.setItem(MSG, m) } catch { /* ignore */ } }
  if (flag === 'cancel') return
  if (flag !== '1') return say(flag === 'off' ? 'LinkedIn sign-in isn’t set up yet.' : 'LinkedIn didn’t let us in. Try again.')
  try {
    const r = await fetch('/api/linkedin?action=me', { credentials: 'same-origin' })
    if (!r.ok) return say('LinkedIn didn’t send your details. Try again.')
    const me = (await r.json()) as LinkedInMe & { photo?: string }
    if (me.photo) setPhoto(await toPhoto(me.photo).catch(() => ''))
    sessionStorage.setItem(ME, JSON.stringify({ name: me.name || '', email: me.email || '' }))
    say(me.photo ? 'Your LinkedIn photo is in.' : 'Signed in with LinkedIn. Your profile has no public photo.')
  } catch {
    say('LinkedIn didn’t send your details. Try again.')
  }
}

/** Name and email LinkedIn sent on this visit (Sign up fills its fields with them). */
let meCache: LinkedInMe | null | undefined
export function takeLinkedInMe(): LinkedInMe | null {
  if (meCache === undefined) {
    try { const v = sessionStorage.getItem(ME); sessionStorage.removeItem(ME); meCache = v ? JSON.parse(v) : null } catch { meCache = null }
  }
  return meCache ?? null
}

/** The one-line result of the last LinkedIn trip, shown once. */
let msgCache: string | null = null
export function useLinkedInMessage() {
  if (msgCache === null) { try { msgCache = sessionStorage.getItem(MSG) || ''; sessionStorage.removeItem(MSG) } catch { msgCache = '' } }
  return msgCache
}
