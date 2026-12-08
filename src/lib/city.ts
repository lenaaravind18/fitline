// One city choice shared by Home and Jobs, kept on this device.
import { useSyncExternalStore } from 'react'
import type { Job } from './jobs'

export const CITIES: Record<string, RegExp> = {
  any: /./,
  bengaluru: /\b(bengaluru|bangalore|blr)\b/i,
  hyderabad: /\b(hyderabad|secunderabad)\b/i,
  chennai: /\bchennai\b/i,
  mumbai: /\b(mumbai|navi mumbai|thane|bombay)\b/i,
  pune: /\bpune\b/i,
  ncr: /\b(delhi|new delhi|ncr|gurgaon|gurugram|noida|faridabad|ghaziabad)\b/i,
  kolkata: /\b(kolkata|calcutta)\b/i,
  ahmedabad: /\b(ahmedabad|gandhinagar)\b/i,
  kochi: /\b(kochi|cochin|trivandrum|thiruvananthapuram)\b/i,
  coimbatore: /\bcoimbatore\b/i,
  jaipur: /\bjaipur\b/i,
  remote: /./,
}
export const CITY_LABELS: Record<string, string> = {
  any: 'Any city', bengaluru: 'Bengaluru', hyderabad: 'Hyderabad', chennai: 'Chennai', mumbai: 'Mumbai', pune: 'Pune', ncr: 'Delhi NCR',
  kolkata: 'Kolkata', ahmedabad: 'Ahmedabad', kochi: 'Kochi / Trivandrum', coimbatore: 'Coimbatore', jaipur: 'Jaipur', remote: 'Remote only',
}
export const CITY_OPTIONS = Object.entries(CITY_LABELS).map(([value, label]) => ({ value, label }))

export function inCity(job: Job, city: string) {
  if (city === 'any' || !CITIES[city]) return true
  if (city === 'remote') return job.remote
  return CITIES[city].test(job.location)
}

const KEY = 'fitline.city'
const listeners = new Set<() => void>()
let current: string | undefined
const read = () => {
  if (current === undefined) { try { current = localStorage.getItem(KEY) || 'any' } catch { current = 'any' } }
  if (!CITIES[current]) current = 'any'
  return current
}
export function setCity(c: string) {
  current = c
  try { localStorage.setItem(KEY, c) } catch { /* private mode */ }
  listeners.forEach((l) => l())
}
export const useCity = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, read, () => 'any')
