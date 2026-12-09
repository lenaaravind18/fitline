// Scout's daily digest: what's new for you since yesterday, what's due, and what's ready to apply.
// Everything is worked out on this device from the live feed and your tracker.
import { useSyncExternalStore } from 'react'
import { isFresh, onTrack, type Ranked } from './match'
import type { Profile } from './parse'
import type { Tracked } from './store'

const DAY = 86400000

export interface Digest {
  /** Roles first seen in the last day (or since your last visit, if that was longer ago) at your minimum fit or above. */
  fresh: Ranked[]
  /** What the shortlist offers: the new roles, or your best open matches when nothing is new. */
  picks: Ranked[]
  picksAreNew: boolean
  /** Applications waiting 7+ days, and interviews in the last 3 days (a thank-you is due). */
  due: Tracked[]
  /** Roles Scout shortlisted that you haven't applied to yet. */
  ready: Tracked[]
}

export function buildDigest(ranked: Ranked[], profile: Profile, tracked: Record<string, Tracked>, lastVisit: number, readyIds: string[]): Digest {
  const since = Math.min(lastVisit, Date.now() - DAY)
  const open = ranked.filter((r) => !tracked[r.job.id] && onTrack(r.fit) && r.fit.overall >= profile.minFit)
  const fresh = open.filter((r) => isFresh(r.job, since))
  const picks = (fresh.length ? fresh : open).slice(0, 8)
  const now = Date.now()
  const due = Object.values(tracked)
    .filter((t) => (t.stage === 'Applied' && now - +new Date(t.updatedAt) > 7 * DAY) || (t.stage === 'Interview' && now - +new Date(t.updatedAt) < 3 * DAY))
    .sort((a, b) => +new Date(a.updatedAt) - +new Date(b.updatedAt))
  const ready = readyIds.map((id) => tracked[id]).filter((t): t is Tracked => !!t && t.stage === 'Saved')
  return { fresh, picks, picksAreNew: fresh.length > 0, due, ready }
}

// ---------- Ready to apply: the roles you shortlisted with Scout ----------
const KEY = 'fitline.ready'
const listeners = new Set<() => void>()
let cache: string[] | undefined
const read = (): string[] => {
  if (cache) return cache
  try { cache = JSON.parse(localStorage.getItem(KEY) || '[]') } catch { cache = [] }
  if (!Array.isArray(cache)) cache = []
  return cache
}
const write = (ids: string[]) => {
  cache = ids.slice(-100)
  try { localStorage.setItem(KEY, JSON.stringify(cache)) } catch { /* storage unavailable */ }
  listeners.forEach((l) => l())
}
export const useReady = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, read, read)
export const markReady = (ids: string[]) => write([...new Set([...read(), ...ids])])
export const unmarkReady = (id: string) => write(read().filter((x) => x !== id))

// ---------- Daily reminder (Android app only) ----------
const REMIND = 'fitline.remind'
export interface Remind { on: boolean; hour: number }
export function readRemind(): Remind {
  try { const v = JSON.parse(localStorage.getItem(REMIND) || ''); if (typeof v?.on === 'boolean') return { on: v.on, hour: +v.hour || 9 } } catch { /* first run */ }
  return { on: false, hour: 9 }
}
export function saveRemind(r: Remind) {
  try { localStorage.setItem(REMIND, JSON.stringify(r)) } catch { /* ignore */ }
}

export const hourLabel = (h: number) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? 'AM' : 'PM'}`
