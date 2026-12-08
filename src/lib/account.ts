// nxtrole account, kept on this device: name, email and a salted SHA-256 hash of the password.
// No server sees it. Logging out locks the app behind the log-in screen; your data stays on the device.
import { useSyncExternalStore } from 'react'

export interface Account { name: string; email: string; salt: string; hash: string; createdAt: string; via?: 'linkedin' }

const ACCOUNT = 'fitline.account'
const SESSION = 'fitline.session'
const subs = new Set<() => void>()
const emit = () => subs.forEach((l) => l())

const read = (): string => {
  try { return `${localStorage.getItem(ACCOUNT) || ''}|${localStorage.getItem(SESSION) || ''}` } catch { return '|' }
}
const parse = (snap: string) => {
  const i = snap.lastIndexOf('|')
  let account: Account | null = null
  try { account = snap.slice(0, i) ? (JSON.parse(snap.slice(0, i)) as Account) : null } catch { account = null }
  return { account, signedIn: !!account && snap.slice(i + 1) === '1' }
}

/** The account on this device, and whether it's signed in. */
export function useAccount() {
  const snap = useSyncExternalStore((l) => { subs.add(l); return () => subs.delete(l) }, read, () => '|')
  return parse(snap)
}
export const getAccount = () => parse(read())

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
async function hashOf(password: string, salt: string) {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${password}`)))
}

export const normEmail = (e: string) => e.trim().toLowerCase()
export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim())

export async function signUp(name: string, email: string, password: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer)
  const account: Account = { name: name.trim(), email: normEmail(email), salt, hash: await hashOf(password, salt), createdAt: new Date().toISOString() }
  localStorage.setItem(ACCOUNT, JSON.stringify(account))
  localStorage.setItem(SESSION, '1')
  emit()
}

/** 'ok', or why it didn't work. */
export async function logIn(email: string, password: string): Promise<'ok' | 'no-account' | 'wrong-password'> {
  const { account } = getAccount()
  if (!account || account.email !== normEmail(email)) return 'no-account'
  if ((await hashOf(password, account.salt)) !== account.hash) return 'wrong-password'
  localStorage.setItem(SESSION, '1')
  emit()
  return 'ok'
}

/**
 * Log in with the name and email LinkedIn confirmed.
 * Same email as this device's account: signed in. No account yet: one is made (LinkedIn is its way in,
 * with a random password nobody knows). A different account on this device is never replaced.
 */
export async function logInWithLinkedIn(name: string, email: string): Promise<'ok' | 'new' | 'other-account' | 'no-email'> {
  if (!validEmail(email)) return 'no-email'
  const { account } = getAccount()
  if (account && account.email !== normEmail(email)) return 'other-account'
  if (account) {
    localStorage.setItem(ACCOUNT, JSON.stringify({ ...account, via: 'linkedin' }))
    localStorage.setItem(SESSION, '1')
    emit()
    return 'ok'
  }
  await signUp(name || email.split('@')[0], email, hex(crypto.getRandomValues(new Uint8Array(24)).buffer))
  const made = getAccount().account
  if (made) localStorage.setItem(ACCOUNT, JSON.stringify({ ...made, via: 'linkedin' }))
  emit()
  return 'new'
}

export function logOut() {
  try { localStorage.removeItem(SESSION) } catch { /* ignore */ }
  emit()
}

/** Removes the account itself (the caller clears the profile and lists). */
export function deleteAccount() {
  try { localStorage.removeItem(ACCOUNT); localStorage.removeItem(SESSION) } catch { /* ignore */ }
  emit()
}
