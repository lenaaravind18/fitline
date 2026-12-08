// Real LinkedIn profiles for a contact type, found through /api/people (Serper → public Google results).
// Only the company name and a role word are sent; nothing from the resume leaves the device.

export interface Person {
  name: string
  headline: string
  url: string
  snippet: string
  /** LinkedIn profile picture, when Google has one. */
  photo?: string
}

export type PeopleResult = { people: Person[] } | { error: 'not-configured' | 'limit' | 'failed' }

const DEPLOYED = 'https://fitline-nu.vercel.app'
// The web app calls its own /api. The Android app and the local dev server have no /api, so they use the live one.
const API = location.protocol.startsWith('http') && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? '' : DEPLOYED

// v2: results now carry profile photos.
try { localStorage.removeItem('fitline.people.v1') } catch { /* private mode */ }
const CACHE_KEY = 'fitline.people.v2'
const WEEK = 7 * 24 * 3600 * 1000

type Cache = Record<string, { at: number; people: Person[] }>
const readCache = (): Cache => {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') } catch { return {} }
}

export async function findPeople(company: string, role: string): Promise<PeopleResult> {
  const id = `${company}|${role}`.toLowerCase()
  const cache = readCache()
  const hit = cache[id]
  if (hit && Date.now() - hit.at < WEEK) return { people: hit.people }
  try {
    const r = await fetch(`${API}/api/people?company=${encodeURIComponent(company)}&role=${encodeURIComponent(role)}`)
    if (r.status === 503) return { error: 'not-configured' }
    if (r.status === 429) return { error: 'limit' }
    if (!r.ok) return { error: 'failed' }
    const { people } = (await r.json()) as { people: Person[] }
    // Keep the cache small: newest 60 searches.
    const next: Cache = { ...cache, [id]: { at: Date.now(), people } }
    const trimmed = Object.fromEntries(Object.entries(next).sort((a, b) => b[1].at - a[1].at).slice(0, 60))
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(trimmed)) } catch { /* storage full: skip caching */ }
    return { people }
  } catch {
    return { error: 'failed' }
  }
}

export const firstNameOf = (name: string) => name.replace(/^(dr|mr|mrs|ms)\.?\s+/i, '').split(/\s+/)[0] || name
