// Screening: the checks a careful job hunter runs before applying, worked out from each person's own
// details (their years of experience, saved CTC and applications), never from a fixed person.
import type { Job } from './jobs'
import { cleanCompany } from './outreach'
import type { Tracked } from './store'

/** Postings older than this are left out: by then most are filled or kept up as evergreen listings. */
export const KEEP_DAYS = 45

// ---------- Trust: a named employer, no fees, no gig work ----------
const HIDDEN_EMPLOYER = /^(company not named|confidential|undisclosed|not disclosed|(a |an |our )?(leading|reputed|top|well[- ]known|large|fast[- ]growing|prestigious)\b.*\b(client|company|mnc|organi[sz]ation|firm|brand|startup|group))$/i
const CLIENT_POST = /\b(for (one of )?our (esteemed |reputed |leading |prestigious )?clients?\b|for a (leading|reputed|top) client|client (name )?(is )?(confidential|undisclosed))/i
const FEE = /\b(registration|security|joining|training|processing|onboarding|application)\s+(fee|fees|deposit|charges?)\b|\brefundable deposit\b|\bpay (a|the) (one[- ]time )?(fee|deposit)\b/i
const OWN_KIT = /\bmust (own|have|possess) (a |an |your own )?(personal )?(macbook|laptop|pc|computer)\b|\b(own|personal) (macbook|laptop) (is )?(required|mandatory|compulsory)\b/i
const GIG = /\b(per hour|hourly (basis|rate|pay)|per task|commission[- ]only|pay per (task|video|lead))\b/i

/** Why a posting can't be trusted, read once from its full text when it loads. */
export function trustIssue(company: string, title: string, text: string): string | undefined {
  if (HIDDEN_EMPLOYER.test(cleanCompany(company).trim())) return 'The employer isn’t named'
  const t = `${title}. ${text}`
  if (FEE.test(t)) return 'Asks for a fee or deposit'
  if (OWN_KIT.test(t)) return 'Asks you to own your own equipment'
  if (GIG.test(t)) return 'Paid per hour or per task, not a salaried role'
  if (CLIENT_POST.test(t)) return 'A recruiter’s post that hides the real employer'
  return undefined
}

/** Also catches jobs cached before the text check existed (their company name alone gives it away). */
export const untrusted = (job: Job) => !!job.trust || HIDDEN_EMPLOYER.test(cleanCompany(job.company).trim())

// ---------- Experience: below your level, or a stretch ----------
const JUNIOR_TITLE = /\b(intern|internship|trainee|apprentice|fresher|graduate trainee|campus)s?\b/i

/** Internships and 0–1 year roles, for someone with 2+ years: left out. */
export function belowLevel(job: Job, years: number) {
  if (years < 2) return false
  return job.seniority === 'Intern' || JUNIOR_TITLE.test(job.title) || (job.expMax !== undefined && job.expMax <= 1)
}

/** Asks for 3+ more years than you have: shown, marked as a stretch. */
export function isStretch(job: Job, years: number) {
  return job.expMin !== undefined && job.expMin >= Math.max(3, Math.round(years) + 3)
}

// ---------- Pay: in lakhs a year (LPA), from the posting and from your saved CTC ----------
const NUM = String.raw`(\d{1,3}(?:\.\d{1,2})?)`
const LAKHS = new RegExp(String.raw`(?:₹|rs\.?|inr)?\s*${NUM}\s*(?:l|lpa|lakhs?|lacs?)?\s*(?:-|–|to)\s*(?:₹|rs\.?|inr)?\s*${NUM}\s*(?:lpa|lakhs?|lacs?|l\b)|(?:₹|rs\.?|inr)\s*${NUM}\s*(?:lpa|lakhs?|lacs?)|\b${NUM}\s*lpa\b`, 'i')
const RUPEES = /(?:₹|rs\.?|inr)\s*([\d,]{5,})(?:\s*(?:-|–|to)\s*(?:₹|rs\.?|inr)?\s*([\d,]{5,}))?([^.]{0,24})/i

/** The pay range a posting states, in LPA; undefined when it doesn't say (most don't). */
export function payRange(text: string): [number, number] | undefined {
  const m = text.match(LAKHS)
  if (m) {
    const a = +(m[1] ?? m[3] ?? m[4]), b = +(m[2] ?? m[3] ?? m[4])
    if (a > 0 && b >= a && b <= 300) return [a, b]
  }
  const r = text.match(RUPEES)
  if (r) {
    const monthly = /month|\bpm\b|\/mo/i.test(r[3] || '')
    const conv = (s: string) => (+s.replace(/,/g, '') * (monthly ? 12 : 1)) / 1e5
    const a = conv(r[1]), b = r[2] ? conv(r[2]) : a
    if (a >= 1 && b >= a && b <= 300) return [Math.round(a * 10) / 10, Math.round(b * 10) / 10]
  }
  return undefined
}

/** Your saved current CTC ("12 LPA", "₹12,00,000", "1 lakh/month") in LPA, if you gave one. */
export function ctcLpa(saved: string): number | undefined {
  if (!saved || /prefer|negotiable|norms/i.test(saved)) return undefined
  const range = payRange(/₹|rs|inr|lpa|lakh|lac/i.test(saved) ? saved : `${saved} LPA`)
  return range?.[0]
}

/** The most a role pays, when that's below what you earn now. */
export function paysBelow(job: Job, ctc?: number): number | undefined {
  return ctc && job.pay && job.pay[1] < ctc ? job.pay[1] : undefined
}

export const lpa = (n: number) => `₹${n % 1 ? n.toFixed(1) : n} LPA`

/** Below the lowest pay you said you'd accept: left out. Roles that don't state pay stay in. */
export const belowFloor = (job: Job, minPay?: number) => !!minPay && !!job.pay && job.pay[1] < minPay

// ---------- Notice period ----------
const IMMEDIATE = /\b(immediate (joiners?|joining|start)|join(ing)? immediately|notice period[^.]{0,30}(immediate|0[- ]?15 days|less than (15|30) days|within (15|30) days)|serving notice)\b/i
export const wantsImmediate = (text: string) => IMMEDIATE.test(text)

/** Days of notice from "Immediate", "30 days", "2 months". */
export function noticeDays(s = ''): number | undefined {
  if (!s) return undefined
  if (/immediate/i.test(s)) return 0
  const m = s.match(/(\d+)\s*(day|week|month)/i)
  if (!m) return undefined
  return +m[1] * (/month/i.test(m[2]) ? 30 : /week/i.test(m[2]) ? 7 : 1)
}

// ---------- Already applied at this company ----------
const companyKey = (c: string) => cleanCompany(c).toLowerCase().replace(/[^a-z0-9]/g, '')

/** Another role you've applied to at the same company (so you don't apply twice by accident). */
export function appliedAt(job: Job, tracked: Record<string, Tracked>): Tracked | undefined {
  const k = companyKey(job.company)
  if (!k) return undefined
  return Object.values(tracked).find((t) => t.stage !== 'Saved' && t.job.id !== job.id && companyKey(t.job.company) === k)
}
