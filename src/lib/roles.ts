// Role suggestions for the Profile roles picker, grouped by track. Users can also type any role.
import { useSyncExternalStore } from 'react'
import { contextFor, onTrack, scoreJob, type Ranked } from './match'
import { allRoles, type Profile } from './parse'
import { roleFamilies } from './skills'

export const ROLE_SUGGESTIONS: Record<string, string[]> = {
  Design: ['UI/UX Designer', 'Product Designer', 'UX Designer', 'UI Designer', 'UX Researcher', 'Interaction Designer', 'Visual Designer', 'Design Lead'],
  Product: ['Product Manager', 'Associate Product Manager', 'Product Owner', 'Technical Program Manager'],
  'Software Engineering': ['UI/UX Developer', 'Frontend Developer', 'Full Stack Developer', 'Backend Developer', 'Software Engineer'],
  Mobile: ['Android Developer', 'iOS Developer', 'Flutter Developer'],
  'Data & Analytics': ['Data Analyst', 'Business Analyst', 'BI Analyst', 'Data Scientist'],
  'Data Engineering': ['Data Engineer', 'Analytics Engineer'],
  'ML & AI': ['ML Engineer', 'AI Engineer'],
  'DevOps & Cloud': ['DevOps Engineer', 'Cloud Engineer', 'SRE'],
  'QA & Testing': ['QA Engineer', 'SDET'],
  Marketing: ['Product Marketing Manager', 'Growth Marketer', 'Content Strategist'],
  Sales: ['Account Executive', 'Business Development'],
  'Customer Success': ['Customer Success Manager'],
}

// Tracks that sit next to each other, so a designer also sees product and UI-engineering roles first.
const NEIGHBOURS: Record<string, string[]> = {
  Design: ['Product', 'Software Engineering'],
  Product: ['Design', 'Data & Analytics'],
  'Software Engineering': ['Mobile', 'Design', 'DevOps & Cloud'],
  'Data & Analytics': ['Data Engineering', 'ML & AI', 'Product'],
  'Data Engineering': ['Data & Analytics', 'ML & AI'],
  'ML & AI': ['Data & Analytics', 'Data Engineering'],
}

/** Suggestions for someone whose main role is `main`: their own track first, then neighbouring ones. */
export function suggestRoles(main: string, taken: string[], limit = 10): string[] {
  const have = new Set(taken.map((r) => r.toLowerCase()))
  const fams = roleFamilies(main)
  const order = [...fams, ...fams.flatMap((f) => NEIGHBOURS[f] || []), ...Object.keys(ROLE_SUGGESTIONS)]
  const out: string[] = []
  for (const f of new Set(order)) for (const r of ROLE_SUGGESTIONS[f] || []) if (!have.has(r.toLowerCase()) && !out.includes(r)) out.push(r)
  return out.slice(0, limit)
}

// ---- Which of your roles the lists show: "all" or one role. Shared by Home and Jobs, kept on the device. ----

const KEY = 'fitline.roleView'
const subs = new Set<() => void>()
const readView = () => { try { return localStorage.getItem(KEY) || 'all' } catch { return 'all' } }
export const setRoleView = (v: string) => { try { localStorage.setItem(KEY, v) } catch { /* private mode */ } subs.forEach((l) => l()) }
export const useRoleView = () => useSyncExternalStore((l) => { subs.add(l); return () => subs.delete(l) }, readView, () => 'all')

/** The roles picked in a view ("all", one role, or several joined with "|"), limited to roles still in the profile. */
export function pickedRoles(profile: Profile, view: string): string[] {
  if (view === 'all') return []
  const mine = allRoles(profile)
  return view.split('|').filter((r) => mine.includes(r))
}

/** Your matches, narrowed to the picked roles: the same scoring, as if each picked role were your only one. */
export function forRole(ranked: Ranked[], profile: Profile, view: string): Ranked[] {
  const picked = pickedRoles(profile, view)
  if (!picked.length) return ranked.filter((r) => onTrack(r.fit))
  const ctxs = picked.map((role) => contextFor({ ...profile, targetRole: role, roles: [], experience: [] }))
  return ranked.filter((r) => ctxs.some((ctx) => onTrack(scoreJob(r.job, ctx))))
}
