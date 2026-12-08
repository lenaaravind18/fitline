// Real LinkedIn profiles for a contact type, found through /api/people (Serper → public Google results).
// Only the company name, a role word and the user's city are sent; nothing from the resume leaves the device.

export interface Person {
  name: string
  headline: string
  url: string
  snippet: string
  /** LinkedIn profile picture, when Google has one. */
  photo?: string
  /** Where LinkedIn says they are, e.g. "Chennai, Tamil Nadu". */
  place?: string
  /** In the user's city, or elsewhere in their state. */
  near?: 'city' | 'state'
}

export type PeopleResult = { people: Person[] } | { error: 'not-configured' | 'limit' | 'failed' }

const DEPLOYED = 'https://fitline-nu.vercel.app'
// The web app calls its own /api. The Android app and the local dev server have no /api, so they use the live one.
const API = location.protocol.startsWith('http') && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? '' : DEPLOYED

// v3: results carry photos and are ordered nearest to the user first.
try { ['v1', 'v2', 'v3'].forEach((v) => localStorage.removeItem('fitline.people.' + v)) } catch { /* private mode */ }
// v4: only people who work at the company now (older lists could include past employees and agency recruiters).
const CACHE_KEY = 'fitline.people.v4'
const WEEK = 7 * 24 * 3600 * 1000

type Cache = Record<string, { at: number; people: Person[] }>
const readCache = (): Cache => {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') } catch { return {} }
}

export async function findPeople(company: string, role: string, city = ''): Promise<PeopleResult> {
  const id = `${company}|${role}|${city}`.toLowerCase()
  const cache = readCache()
  const hit = cache[id]
  if (hit && Date.now() - hit.at < WEEK) return { people: hit.people }
  try {
    const r = await fetch(`${API}/api/people?company=${encodeURIComponent(company)}&role=${encodeURIComponent(role)}${city ? `&city=${encodeURIComponent(city)}` : ''}`)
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

/** Just the city from a profile location: "Chennai, Tamil Nadu" -> "Chennai". */
export const cityOf = (location?: string) => (location || '').split(/[,·]/)[0].trim().slice(0, 40)
