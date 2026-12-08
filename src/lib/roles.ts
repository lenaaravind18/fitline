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

// More real titles people search for, beyond the suggestions above. Only titles from these lists can be added as extra roles.
const MORE_TITLES = [
  'Graphic Designer', 'Motion Designer', 'Brand Designer', 'Service Designer', 'Design Manager', 'UX Writer', 'Product Design Lead',
  'Senior Product Manager', 'Group Product Manager', 'Program Manager', 'Project Manager', 'Scrum Master',
  'Software Developer', 'Web Developer', 'React Developer', 'Angular Developer', 'Java Developer', 'Python Developer', '.NET Developer', 'Node.js Developer',
  'React Native Developer', 'Mobile Developer', 'Game Developer', 'Embedded Engineer', 'Solutions Architect', 'Software Architect', 'Engineering Manager', 'Tech Lead',
  'Platform Engineer', 'Security Engineer', 'Cybersecurity Analyst', 'Network Engineer', 'Database Administrator', 'Systems Administrator', 'Support Engineer',
  'Automation Tester', 'Manual Tester', 'Test Engineer',
  'Product Analyst', 'Financial Analyst', 'Marketing Analyst', 'Operations Analyst', 'Research Analyst', 'MIS Executive', 'Data Architect', 'Big Data Engineer',
  'Machine Learning Engineer', 'NLP Engineer', 'Computer Vision Engineer', 'Prompt Engineer', 'Research Scientist',
  'SAP Consultant', 'Salesforce Developer', 'Functional Consultant', 'Technical Writer',
  'Digital Marketing Manager', 'SEO Specialist', 'Social Media Manager', 'Content Writer', 'Marketing Manager', 'Brand Manager',
  'Sales Manager', 'Inside Sales Executive', 'Business Development Manager', 'Account Manager', 'Customer Support Executive',
  'HR Executive', 'Talent Acquisition Specialist', 'Recruiter', 'HR Business Partner', 'Operations Manager', 'Chartered Accountant', 'Accountant',
]

/** Every role title the app knows, suggestions first. */
export const ROLE_TITLES: string[] = [...new Set([...Object.values(ROLE_SUGGESTIONS).flat(), ...MORE_TITLES])]

// Short forms people type, and what they mean.
const ALIASES: Record<string, string[]> = {
  pm: ['Product Manager', 'Project Manager', 'Program Manager'], apm: ['Associate Product Manager'], tpm: ['Technical Program Manager'],
  ux: ['UX Designer', 'UI/UX Designer', 'UX Researcher'], ui: ['UI Designer', 'UI/UX Designer', 'UI/UX Developer'],
  sde: ['Software Engineer', 'Software Developer'], swe: ['Software Engineer'], fe: ['Frontend Developer'], be: ['Backend Developer'],
  qa: ['QA Engineer', 'Test Engineer'], ml: ['ML Engineer', 'Machine Learning Engineer'], ai: ['AI Engineer'], bi: ['BI Analyst'],
  ba: ['Business Analyst'], da: ['Data Analyst'], ds: ['Data Scientist'], hr: ['HR Executive', 'HR Business Partner'], ca: ['Chartered Accountant'],
}

/** The known title for what was typed, if there is one ("ux designer" → "UX Designer"). */
export function canonicalRole(text: string): string | undefined {
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ')
  return ROLE_TITLES.find((r) => r.toLowerCase() === t)
}

/** Known titles matching what's typed: short forms, then titles starting with it, then any word starting with it. */
export function searchRoles(text: string, taken: string[], limit = 6): string[] {
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!t) return []
  const have = new Set(taken.map((r) => r.toLowerCase()))
  const words = (r: string) => r.toLowerCase().split(/[\s/.-]+/)
  const hits = [
    ...(ALIASES[t] || []),
    ...ROLE_TITLES.filter((r) => r.toLowerCase().startsWith(t)),
    ...ROLE_TITLES.filter((r) => words(r).some((w) => w.startsWith(t)) || (t.length > 2 && r.toLowerCase().includes(t))),
  ]
  return [...new Set(hits)].filter((r) => !have.has(r.toLowerCase())).slice(0, limit)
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
