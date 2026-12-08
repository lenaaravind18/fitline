// Everything the in-app Apply sheet needs: where the form lives, the user's details, saved answers and a cover letter.
import { useSyncExternalStore } from 'react'
import type { Job } from './jobs'
import type { Fit } from './match'
import { cleanCompany, contactsFrom } from './outreach'
import type { Profile } from './parse'

/**
 * The company's own application form, in a version that can sit inside Fitwise.
 * Greenhouse publishes an embeddable form and Lever's apply page allows framing.
 * Ashby and the remote job boards refuse to be framed, so those open in a new tab.
 */
export function embedUrl(job: Job): string | undefined {
  const gh = job.id.match(/^gh-(.+)-(\d+)$/)
  if (gh) return `https://job-boards.greenhouse.io/embed/job_app?for=${encodeURIComponent(gh[1])}&token=${gh[2]}`
  if (job.id.startsWith('lv-') && /^https:\/\/jobs\.lever\.co\//.test(job.url)) return `${job.url.replace(/\/$/, '')}/apply`
  return undefined
}

/** Answers forms ask again and again. Typed once, kept on this device. */
export interface Answers {
  noticePeriod: string
  currentSalary: string
  expectedSalary: string
  workAuth: string
  relocate: string
  pronouns: string
}
const EMPTY: Answers = { noticePeriod: '', currentSalary: '', expectedSalary: '', workAuth: '', relocate: '', pronouns: '' }
const KEY = 'fitline.answers'
const listeners = new Set<() => void>()
let cached: Answers | undefined
const read = (): Answers => {
  if (cached) return cached
  try { cached = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { cached = EMPTY }
  return cached as Answers
}
export function saveAnswer<K extends keyof Answers>(k: K, v: string) {
  cached = { ...read(), [k]: v }
  try { localStorage.setItem(KEY, JSON.stringify(cached)) } catch { /* private mode */ }
  listeners.forEach((l) => l())
}
export const useAnswers = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, read, () => EMPTY)

/** The details a form asks for, straight from the resume. */
export function detailsFrom(profile: Profile) {
  const c = contactsFrom(profile.resumeText)
  const [first, ...rest] = (profile.name || '').split(/\s+/)
  const now = profile.experience[0]
  return {
    fullName: profile.name,
    firstName: first || '',
    lastName: rest.join(' '),
    email: c.email || '',
    phone: c.phone || '',
    location: profile.location,
    linkedin: c.linkedin ? (c.linkedin.startsWith('http') ? c.linkedin : `https://${c.linkedin}`) : '',
    portfolio: c.portfolio ? (c.portfolio.startsWith('http') ? c.portfolio : `https://${c.portfolio}`) : '',
    currentTitle: (now?.title || profile.targetRole || '').replace(/\s*\(.*?\)\s*/g, ' ').trim(),
    currentCompany: cleanCompany(now?.company),
    years: profile.years >= 1 ? String(Math.round(profile.years)) : '',
    college: profile.education[0] || '',
  }
}

/** A short cover letter from the resume and this post. Plain, specific, under 200 words. */
export function coverLetter(profile: Profile, job: Job, fit: Fit) {
  const d = detailsFrom(profile)
  const skills = fit.matched.slice(0, 4)
  const list = skills.length > 1 ? `${skills.slice(0, -1).join(', ')} and ${skills[skills.length - 1]}` : skills[0] || profile.targetRole
  const yrs = d.years ? `${d.years} years` : 'hands-on experience'
  const where = d.currentCompany ? ` at ${d.currentCompany}` : ''
  const exp = profile.experience.slice(0, 2).map((e) => cleanCompany(e.company)).filter(Boolean)
  const across = exp.length > 1 ? ` across ${exp.join(' and ')}` : ''
  return [
    `Dear ${job.company} hiring team,`,
    `I'm applying for the ${job.title} role. I'm a ${d.currentTitle || profile.targetRole}${where} with ${yrs}${across}, and the work this role describes is close to what I do every day: ${list}.`,
    fit.reasons.length ? `What stood out to me in the post is the focus on ${job.department ? job.department.toLowerCase() : 'the product'}${job.remote ? ' and the remote setup' : ''}. I'd bring a habit of turning research and constraints into shipped, measurable work, and I'm comfortable working closely with engineering and product from the first sketch to release.` : '',
    `My resume is attached${d.portfolio ? `, and my work is at ${d.portfolio}` : ''}. I'd welcome a conversation about the role.`,
    `Thank you for your time,\n${d.fullName}${d.phone ? `\n${d.phone}` : ''}${d.email ? `\n${d.email}` : ''}`,
  ].filter(Boolean).join('\n\n')
}
