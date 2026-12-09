// Explainable fit score: Skills 45%, Experience 25%, Role alignment 30%.
import type { Job } from './jobs'
import { allRoles, expandRole, profileFamilies, type Profile } from './parse'
import { belowFloor, belowLevel, KEEP_DAYS, untrusted } from './screen'
import { norm, type Seniority } from './skills'

/** The job is the kind of role you do or want (same track, or your core job title). */
export const onTrack = (fit: Fit) => fit.role >= 60

export interface Fit {
  overall: number
  skills: number
  experience: number
  role: number
  matched: string[]
  missing: string[]
  reasons: string[]
}

const RANGE_BY_SENIORITY: Record<Seniority, [number, number | undefined]> = {
  Intern: [0, 1],
  Entry: [0, 2],
  Mid: [2, 6],
  Senior: [5, undefined],
  Lead: [8, undefined],
  Manager: [7, undefined],
}

const STOP = new Set(['senior', 'sr', 'junior', 'jr', 'lead', 'staff', 'principal', 'i', 'ii', 'iii', 'iv', 'the', 'and', 'of', 'for', 'a', '-', '&', 'associate', 'intern', 'head', 'remote', 'india', 'team', 'new', 'grad'])

function titleTokens(s: string) {
  return new Set(norm(s).split(/[ /,()-]+/).filter((t) => t.length > 1 && !STOP.has(t)))
}

/** One role the user wants: its title words and its core noun ("designer" in "Product Designer"). */
interface RoleTarget { tokens: Set<string>; core?: string }
export interface MatchContext { skills: Set<string>; families: Set<string>; roles: RoleTarget[]; years: number }

export function contextFor(p: Profile): MatchContext {
  return {
    skills: new Set(p.skills),
    families: new Set(profileFamilies(p)),
    // The main role also counts the current job title; extra roles from Profile count on their own.
    roles: allRoles(p).map((r, i) => {
      const title = expandRole(r)
      return { tokens: titleTokens([title, ...(i === 0 ? p.experience.slice(0, 1).map((e) => e.title) : [])].join(' ')), core: [...titleTokens(title)].pop() }
    }),
    years: p.years,
  }
}

const clamp = (n: number) => Math.max(0, Math.min(1, n))

export function scoreJob(job: Job, ctx: MatchContext): Fit {
  const reasons: string[] = []

  // Skills
  const matched = job.skills.filter((s) => ctx.skills.has(s))
  const missing = job.skills.filter((s) => !ctx.skills.has(s))
  let skills: number
  if (job.skills.length === 0) skills = ctx.families.size && job.families.some((f) => ctx.families.has(f)) ? 0.6 : 0.3
  // Long posts list nice-to-haves too, so full marks needs ~85% of up to 12 listed skills.
  else skills = clamp(matched.length / Math.max(3, Math.min(job.skills.length, 12) * 0.85))
  if (matched.length) reasons.push(`You have ${matched.length} of the ${job.skills.length} skills this post mentions`)

  // Experience
  const [dMin, dMax] = RANGE_BY_SENIORITY[job.seniority]
  const min = job.expMin ?? dMin
  const max = job.expMax ?? (job.expMin !== undefined ? undefined : dMax)
  const y = ctx.years
  let experience = 1
  if (y < min) experience = clamp(1 - (min - y) * 0.2)
  else if (max !== undefined && y > max + 2) experience = clamp(1 - (y - max - 2) * 0.12)
  const reqText = job.expMin !== undefined ? (job.expMax !== undefined ? `${job.expMin}–${job.expMax} yrs` : `${job.expMin}+ yrs`) : `${job.seniority.toLowerCase()} level`
  if (y >= min && (max === undefined || y <= max + 0.5)) reasons.push(`Your ${fmtYears(y)} fits the ${reqText} it asks for`)
  else if (y < min) reasons.push(`Asks for ${reqText}; you have ${fmtYears(y)}`)
  else if (experience >= 0.85) reasons.push(`You're a little above the ${reqText} it asks for`)
  else reasons.push(`You may be more senior than this ${reqText} role`)

  // Role alignment
  const famHit = job.families.some((f) => ctx.families.has(f))
  const jt = titleTokens(job.title)
  // Score against each role you want and keep the best, so a Product Designer job counts fully
  // for someone who also wants Product Designer roles, not just their main UI/UX Designer one.
  let role = 0
  for (const target of ctx.roles.length ? ctx.roles : [{ tokens: new Set<string>() } as RoleTarget]) {
    let overlap = 0
    for (const t of jt) if (target.tokens.has(t)) overlap++
    const sim = jt.size ? overlap / Math.min(jt.size, Math.max(target.tokens.size, 1)) : 0
    let r = Math.max(famHit ? 0.75 : 0.15, sim)
    // The core noun of the role you want ("analyst" in "Data Analyst") matters more than shared words.
    const hasCore = !!target.core && jt.has(target.core)
    if (famHit && overlap >= 2 && hasCore) r = 1
    else if (famHit && hasCore) r = Math.max(r, 0.9)
    else if (famHit && overlap >= 1) r = Math.max(Math.min(r, 0.8), 0.75)
    else if (hasCore) r = Math.max(r, 0.6)
    role = Math.max(role, r)
  }
  // A specialised track you haven't worked in (Test, Security, ML…) caps role alignment.
  const otherTrack = job.families.find((f) => !ctx.families.has(f) && f !== 'Software Engineering')
  if (otherTrack && role > 0.7) role = 0.7
  if (famHit) reasons.push(`Same track as your work: ${job.families.find((f) => ctx.families.has(f))}`)

  // A different job (Marketing Ops for a designer) can share a few skills; it should never look like a strong match.
  let overall = Math.round((skills * 0.45 + experience * 0.25 + role * 0.3) * 100)
  if (role < 0.5) overall = Math.min(overall, 55)
  return {
    overall,
    skills: Math.round(skills * 100),
    experience: Math.round(experience * 100),
    role: Math.round(role * 100),
    matched,
    missing,
    reasons,
  }
}

export function fmtYears(y: number) {
  if (y <= 0) return 'no full-time experience'
  if (y < 1) return 'under a year'
  const r = Math.round(y)
  return `${r} year${r === 1 ? '' : 's'}`
}

export interface Ranked { job: Job; fit: Fit }

export function inRegions(job: Job, regions: Profile['regions']) {
  if (!regions.length || regions.includes('Anywhere')) return true
  return (regions.includes('India') && job.india) || (regions.includes('Remote') && job.remoteIndia)
}

const DAY = 86400000
/** Roles posted longer ago than this are left out: careers pages keep filled and evergreen listings for months. */
export const MAX_AGE_DAYS = KEEP_DAYS
/** How long a role counts as new. */
export const NEW_DAYS = 14

/** Days since the role was posted (or since we first saw it, when the board gives no date). */
export function ageDays(job: Job) {
  return (Date.now() - +new Date(job.postedAt || job.firstSeen)) / DAY
}

/** New to you: posted recently, and you haven't seen it before (since = your last visit, ms). */
export function isFresh(job: Job, since: number) {
  return ageDays(job) <= NEW_DAYS && +new Date(job.firstSeen) > since
}

/** Older posts sink below recent ones of similar fit; the fit shown is unchanged. */
function agePenalty(job: Job) {
  const d = ageDays(job)
  return d <= 21 ? 0 : d <= 35 ? 2 : 4
}

/** Passes the checks a careful job hunter runs first: recent, a named employer with no fees, not below your level or your lowest pay. */
export function passesScreen(job: Job, p: Profile) {
  return ageDays(job) <= MAX_AGE_DAYS && !untrusted(job) && !belowLevel(job, p.years) && !belowFloor(job, p.minPay)
}

/** Roles that span two of your tracks (design and code, say) rank a little higher than ones that use only one. */
function spanLift(job: Job, ctx: MatchContext) {
  return job.families.filter((f) => ctx.families.has(f)).length >= 2 ? 4 : 0
}

/** How many postings the checks left out, and why. */
export function screenedOut(jobs: Job[], p: Profile) {
  let old = 0, trust = 0, junior = 0, pay = 0
  for (const j of jobs) {
    if (!inRegions(j, p.regions)) continue
    if (ageDays(j) > MAX_AGE_DAYS) old++
    else if (untrusted(j)) trust++
    else if (belowLevel(j, p.years)) junior++
    else if (belowFloor(j, p.minPay)) pay++
  }
  return { old, trust, junior, pay }
}

export function rankJobs(jobs: Job[], p: Profile): Ranked[] {
  const ctx = contextFor(p)
  return jobs
    .filter((j) => inRegions(j, p.regions) && passesScreen(j, p))
    .map((job) => ({ job, fit: scoreJob(job, ctx) }))
    .sort((a, b) => b.fit.overall - agePenalty(b.job) + spanLift(b.job, ctx) - (a.fit.overall - agePenalty(a.job) + spanLift(a.job, ctx)) || ageDays(a.job) - ageDays(b.job))
}

export function fitTone(n: number): 'green' | 'amber' | 'neutral' {
  return n >= 75 ? 'green' : n >= 55 ? 'amber' : 'neutral'
}

export function timeAgo(iso?: string) {
  if (!iso) return ''
  const s = (Date.now() - +new Date(iso)) / 1000
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`
  if (s < 86400) return `${Math.round(s / 3600)}h ago`
  const d = Math.round(s / 86400)
  if (d < 30) return `${d}d ago`
  const m = Math.round(d / 30)
  return m < 12 ? `${m}mo ago` : `${Math.round(m / 12)}y ago`
}
