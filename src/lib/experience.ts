// Years-of-experience filter (0–2, 2–4, 4–8, 8+), shared by Home, Jobs and Scout and kept on this device.
import { useSyncExternalStore } from 'react'
import type { Job } from './jobs'
import type { Seniority } from './skills'

export const EXP_LABELS: Record<string, string> = { any: 'Any experience', '0-2': '0–2 years', '2-4': '2–4 years', '4-8': '4–8 years', '8+': '8+ years' }
export const EXP_OPTIONS = Object.entries(EXP_LABELS).map(([value, label]) => ({ value, label }))
const BUCKETS: Record<string, [number, number]> = { '0-2': [0, 2], '2-4': [2, 4], '4-8': [4, 8], '8+': [8, 40] }

// When a post doesn't state years, its title's level stands in.
const BY_LEVEL: Record<Seniority, [number, number]> = { Intern: [0, 1], Entry: [0, 2], Mid: [2, 6], Senior: [5, 12], Lead: [8, 20], Manager: [7, 20] }

/** The years a job asks for: "3–5 years" as written, "5+ years" read as 5–8, otherwise from the level. */
export function yearsAsked(job: Pick<Job, 'expMin' | 'expMax' | 'seniority'>): [number, number] {
  if (job.expMin !== undefined) return [job.expMin, job.expMax ?? job.expMin + 3]
  return BY_LEVEL[job.seniority] || [2, 6]
}

/** True when the job's years overlap the range: a "3–5 years" role shows under both 2–4 and 4–8. */
/** `range` may list several buckets ("0-2,2-4"): the job matches if it overlaps any of them. */
export function inYears(job: Pick<Job, 'expMin' | 'expMax' | 'seniority'>, range: string | [number, number]) {
  const ranges = typeof range === 'string' ? range.split(',').map((k) => BUCKETS[k]).filter(Boolean) : [range]
  if (!ranges.length) return true
  const [lo, hi] = yearsAsked(job)
  return ranges.some((r) => lo <= r[1] && hi >= r[0])
}

const KEY = 'fitline.exp'
const listeners = new Set<() => void>()
let current: string | undefined
const read = () => {
  if (current === undefined) { try { current = localStorage.getItem(KEY) || 'any' } catch { current = 'any' } }
  current = current.split(',').filter((k) => k !== 'any' && EXP_LABELS[k]).join(',') || 'any'
  return current
}
export function setExp(v: string) {
  current = v
  try { localStorage.setItem(KEY, v) } catch { /* private mode */ }
  listeners.forEach((l) => l())
}
export const useExp = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, read, () => 'any')
