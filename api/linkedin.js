// Log in with LinkedIn (OpenID Connect) for nxtrole: brings your name, email and photo into the app.
//
//   GET /api/linkedin?action=status  -> { enabled }            (are the keys set in Vercel?)
//   GET /api/linkedin?action=start   -> redirect to LinkedIn
//   GET /api/linkedin?code=…&state=… -> LinkedIn comes back here; we swap the code for a token
//   GET /api/linkedin?action=me      -> { name, email, photo } once, then the token is forgotten
//
// Keys live in the Vercel env vars LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET and never reach the browser.
// Nothing is stored on the server: the token sits in a short-lived HttpOnly cookie until the app reads it once.
// No personal data goes in any URL; the app is only told "?li=1" (done) or "?li=error".

import { randomBytes } from 'node:crypto'

// LinkedIn only returns to addresses listed in the LinkedIn app, so the way back is picked from these.
const SITES = ['nxtrole.vercel.app', 'fitline-nu.vercel.app']
const redirectFor = (req) => {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
  return `https://${SITES.includes(host) ? host : SITES[1]}/api/linkedin`
}
const ALLOWED = [/^https:\/\/(nxtrole|fitline-nu)\.vercel\.app$/, /^https:\/\/fitline-[\w-]+-lena-aravinds-projects\.vercel\.app$/, /^https?:\/\/localhost(:\d+)?$/, /^capacitor:\/\/localhost$/]

const cookie = (name, value, maxAge) => `${name}=${value}; Path=/api/linkedin; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`
const readCookie = (req, name) => (String(req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(name + '=')) || '').slice(name.length + 1)
const back = (res, flag, cookies = []) => {
  res.setHeader('Set-Cookie', cookies)
  res.setHeader('Cache-Control', 'no-store')
  res.redirect(302, `/?li=${flag}`)
}

export default async function handler(req, res) {
  const id = process.env.LINKEDIN_CLIENT_ID
  const secret = process.env.LINKEDIN_CLIENT_SECRET
  const { action, code, state, error } = req.query || {}
  res.setHeader('Cache-Control', 'no-store')

  if (action === 'status') return res.status(200).json({ enabled: Boolean(id && secret) })
  if (!id || !secret) return action === 'me' ? res.status(503).json({ error: 'not-configured' }) : back(res, 'off')

  if (action === 'start') {
    const s = randomBytes(16).toString('hex')
    res.setHeader('Set-Cookie', cookie('li_state', s, 600))
    const url = new URL('https://www.linkedin.com/oauth/v2/authorization')
    url.search = new URLSearchParams({ response_type: 'code', client_id: id, redirect_uri: redirectFor(req), state: s, scope: 'openid profile email' }).toString()
    return res.redirect(302, url.toString())
  }

  if (action === 'me') {
    const origin = req.headers.origin
    if (origin && !ALLOWED.some((r) => r.test(origin))) return res.status(403).json({ error: 'origin' })
    const token = readCookie(req, 'li_token')
    // Whatever happens, the token is used once.
    res.setHeader('Set-Cookie', cookie('li_token', '', 0))
    if (!token) return res.status(401).json({ error: 'no-session' })
    try {
      const r = await fetch('https://api.linkedin.com/v2/userinfo', { headers: { Authorization: `Bearer ${token}` } })
      if (!r.ok) return res.status(502).json({ error: 'userinfo' })
      const u = await r.json()
      // LinkedIn photo links expire, so send the picture itself (small, as a data URL) for the device to keep.
      let photo = ''
      if (u.picture && /^https:\/\/media\.licdn\.com\//.test(u.picture)) {
        const p = await fetch(u.picture)
        const type = p.headers.get('content-type') || ''
        if (p.ok && type.startsWith('image/')) {
          const buf = Buffer.from(await p.arrayBuffer())
          if (buf.length < 1_500_000) photo = `data:${type};base64,${buf.toString('base64')}`
        }
      }
      return res.status(200).json({ name: u.name || [u.given_name, u.family_name].filter(Boolean).join(' '), email: u.email_verified === false ? '' : u.email || '', photo })
    } catch {
      return res.status(502).json({ error: 'linkedin' })
    }
  }

  // LinkedIn coming back with a code (or an error, e.g. the person pressed Cancel).
  const clearState = cookie('li_state', '', 0)
  if (error || !code) return back(res, error === 'user_cancelled_login' || error === 'user_cancelled_authorize' ? 'cancel' : 'error', [clearState])
  if (!state || state !== readCookie(req, 'li_state')) return back(res, 'error', [clearState])
  try {
    const r = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code: String(code), redirect_uri: redirectFor(req), client_id: id, client_secret: secret }).toString(),
    })
    const t = await r.json().catch(() => ({}))
    if (!r.ok || !t.access_token) return back(res, 'error', [clearState])
    return back(res, '1', [clearState, cookie('li_token', t.access_token, 300)])
  } catch {
    return back(res, 'error', [clearState])
  }
}
