// People to contact about a job, and a drafted message for each.
// LinkedIn has no free people API, so we hand the user a LinkedIn search they open in their own account.
import type { Job } from './jobs'
import type { Fit } from './match'
import type { Profile } from './parse'
import { roleFamilies } from './skills'

export type ContactKind = 'recruiter' | 'manager' | 'peer' | 'alumni'

export interface ContactTarget {
  kind: ContactKind
  title: string
  why: string
  linkedin: string
  google: string
  /** Company and role words used to look up real profiles (see api/people.js). */
  search: { company: string; role: string }
  /** Connection request note: free LinkedIn accounts allow 200 characters. */
  note: string
  /** Longer message once connected, or as an InMail. */
  message: string
  /** Asking for a referral: for people in the same role and alumni. */
  referral?: string
}

export const NOTE_LIMIT = 200

const MANAGER_BY_FAMILY: Record<string, string> = {
  'Software Engineering': 'Engineering Manager',
  'Data & Analytics': 'Analytics Manager',
  'Data Engineering': 'Data Engineering Manager',
  'ML & AI': 'ML Engineering Manager',
  'DevOps & Cloud': 'Infrastructure Manager',
  Mobile: 'Mobile Engineering Manager',
  'QA & Testing': 'QA Manager',
  Security: 'Security Manager',
  Design: 'Design Manager',
  Product: 'Director of Product',
  Marketing: 'Marketing Manager',
  Sales: 'Sales Manager',
  'Customer Success': 'Customer Success Manager',
  Finance: 'Finance Manager',
  'People & HR': 'HR Manager',
  Operations: 'Operations Manager',
  'SAP & ERP': 'SAP Practice Lead',
}

/** "Senior Backend Engineer, Payments (Remote)" → "Backend Engineer" */
function coreTitle(title: string) {
  return title
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .split(/\s[-–|,:]\s|,|\|/)[0]
    .replace(/\b(senior|sr\.?|junior|jr\.?|staff|principal|lead|associate|i{1,3}|iv|\d)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim() || title
}

const firstName = '[Name]'

function linkedinPeople(keywords: string) {
  return `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(keywords)}&origin=GLOBAL_SEARCH_HEADER`
}
function googleXray(company: string, role: string) {
  return `https://www.google.com/search?q=${encodeURIComponent(`site:linkedin.com/in "${company}" "${role}"`)}`
}

/** Trims a note to the limit by dropping optional sentences, then hard-cutting at a word. */
function fit200(parts: (string | false | undefined)[]) {
  const ps = parts.filter(Boolean) as string[]
  let s = ps.join(' ')
  while (s.length > NOTE_LIMIT && ps.length > 2) { ps.splice(ps.length - 2, 1); s = ps.join(' ') }
  if (s.length > NOTE_LIMIT) s = s.slice(0, NOTE_LIMIT - 1).replace(/\s+\S*$/, '') + '…'
  return s
}

function college(profile: Profile) {
  const line = profile.education.find((e) => /university|college|institute|iit|nit|bits|iiit/i.test(e))
  if (!line) return ''
  const m = line.match(/([A-Z][\w.&'-]*(?:\s+(?:of|and|&|[A-Z][\w.&'-]*))*\s+(?:University|College|Institute(?:\s+of\s+[A-Z]\w+)*)|IIT\s?\w+|NIT\s?\w+|BITS\s?\w+|IIIT\s?\w+|[A-Z]{2,6}\s+University|VIT(?:\s+University)?)/)
  return (m?.[0] || '').trim()
}


const CITY = /\s*[,·-]?\s*(chennai|bangalore|bengaluru|hyderabad|mumbai|pune|delhi|new delhi|noida|gurgaon|gurugram|kolkata|kochi|coimbatore|ahmedabad|remote|india)\s*$/i

/** "Kebs.ai (AI-First B2B SaaS Startup) Chennai" → "Kebs.ai" */
export function cleanCompany(c = '') {
  let s = c.replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim()
  for (let i = 0; i < 2; i++) s = s.replace(CITY, '').trim()
  return s
}

/** Email, phone and links from the top of the resume, for the sign-off. */
export function contactsFrom(text = '') {
  const top = text.slice(0, 1500)
  const email = top.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0]
  const phone = top.match(/\+?\d[\d\s-]{8,14}\d/)?.[0]?.replace(/\s+/g, ' ')
  const linkedin = top.match(/(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[\w-]+\/?/i)?.[0]
  // A labelled link wins ("Portfolio: lenaaravind.tech"); otherwise the first web address that isn't LinkedIn or the email's domain.
  const labelled = top.match(/(?:portfolio|website|web|site)\s*[:\-–]?\s*((?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+(?:\/[\w./-]*)?)/i)?.[1]
  const sites = [...top.matchAll(/(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|in|io|me|design|co|dev|net|site|xyz|tech|app|art|studio|page|work|portfolio|framer\.website|framer\.ai|behance\.net|dribbble\.com|notion\.site|github\.io|vercel\.app)(?:\/[\w./-]*)?/gi)].map((m) => m[0])
  const emailDomain = email?.split('@')[1]?.toLowerCase()
  const portfolio = labelled || sites.find((u) => !/linkedin\.com/i.test(u) && u.toLowerCase() !== emailDomain && !email?.toLowerCase().includes(u.toLowerCase()))
  return { email, phone, linkedin, portfolio }
}

export function outreachFor(profile: Profile, job: Job, fit: Fit): ContactTarget[] {
  // Tidy half-spaced dashes from job boards: "Analyst -Financial" -> "Analyst – Financial".
  const role = coreTitle(job.title).replace(/\s+-(?=\S)|(?<=\S)-\s+/g, ' – ')
  const company = job.company
  const fam = job.families[0] || roleFamilies(job.title)[0]
  const managerTitle = MANAGER_BY_FAMILY[fam] || (job.department ? `${job.department} Manager` : 'Hiring Manager')
  // The skills this job asks for that you have; failing that, your own top skills. Never the job title.
  const skills = fit.matched.length ? fit.matched.slice(0, 2) : profile.skills.slice(0, 2)
  const skillText = skills.length === 2 ? `${skills[0]} and ${skills[1]}` : skills[0] || ''
  const asRole = `as a ${profile.targetRole || 'professional'}`
  const n = Math.round(profile.years)
  const years = profile.years >= 1 ? `${n} year${n === 1 ? '' : 's'}` : 'hands-on experience'
  const spent = skillText
    ? (profile.years >= 1 ? `I've spent ${years} on ${skillText}.` : `I've been working with ${skillText}.`)
    : (profile.years >= 1 ? `I've spent ${years} ${asRole}.` : `I've been working ${asRole}.`)
  const bring = skillText
    ? (profile.years >= 1 ? `I bring ${years} with ${skillText}.` : `I work with ${skillText}.`)
    : (profile.years >= 1 ? `I bring ${years} ${asRole}.` : `I work ${asRole}.`)
  const over = profile.years >= 1 ? `Over ${years} I've` : `So far I've`
  const fullName = profile.name && profile.name !== 'You' ? profile.name : '[Your name]'
  const me = fullName === '[Your name]' ? fullName : fullName.split(' ')[0]
  const uni = college(profile)
  const now = profile.experience[0]
  const nowCompany = cleanCompany(now?.company)
  const myTitle = (now?.title || profile.targetRole || role).replace(/\s*\(.*?\)\s*/g, ' ').trim()
  // "I'm Lena, a Senior Product Designer at Kebs.ai" — from the resume, so nothing needs filling in.
  const intro = `I'm ${me === '[Your name]' ? 'a' : `${me}, a`} ${myTitle}${nowCompany && nowCompany !== company ? ` at ${nowCompany}` : ''}`
  // Ends a sentence after the intro without doubling a full stop ("Fintech Co." + ".").
  const introEnd = /\.$/.test(intro) ? intro : `${intro}.`
  const c = contactsFrom(profile.resumeText)
  const reach = [c.phone, c.email].filter(Boolean).join(' · ')
  const links = [c.linkedin && `LinkedIn: ${c.linkedin}`, c.portfolio && `Portfolio: ${c.portfolio}`].filter(Boolean).join('\n')
  const sign = `\n\nThanks,\n${fullName}${reach ? `\n${reach}` : ''}${links ? `\n${links}` : ''}`
  const link = `\n\nJob post: ${job.url}`
  const top3 = fit.matched.slice(0, 3).join(', ') || profile.skills.slice(0, 3).join(', ') || profile.targetRole
  const referral = (who: string) =>
    `Hi ${firstName},\n\n${intro} with ${profile.years >= 1 ? `${years} of experience` : 'hands-on experience'} in ${top3}. ` +
    `I'm applying for the ${job.title} role at ${company}${who}, and I think my work lines up well with what the team needs.` +
    `\n\nWould you be open to referring me? Here's everything you'd need, so it only takes a couple of minutes:` +
    `\n• Role: ${job.title}${job.department ? ` (${job.department})` : ''}` +
    `\n• Job post: ${job.url}` +
    `\n• Name: ${fullName}` +
    (c.email ? `\n• Email: ${c.email}` : '') +
    (c.linkedin ? `\n• LinkedIn: ${c.linkedin}` : '') +
    (c.portfolio ? `\n• Portfolio: ${c.portfolio}` : '') +
    `\n\nI can send my resume here or by email. If a referral isn't possible, any advice on the team would still help a lot.` +
    `\n\nThank you,\n${fullName}${reach ? `\n${reach}` : ''}`

  const out: ContactTarget[] = [
    {
      kind: 'recruiter',
      title: `Recruiters at ${company}`,
      why: 'They screen applications and can flag yours to the hiring team.',
      linkedin: linkedinPeople(`${company} recruiter`),
      google: googleXray(company, 'recruiter'),
      search: { company, role: 'recruiter' },
      note: fit200([
        `Hi ${firstName}, ${introEnd}`,
        `I've applied for the ${role} role at ${company}.`,
        bring,
        'Could you point me to the right person on the hiring team?',
      ]),
      message:
        `Hi ${firstName},\n\nI've just applied for the ${job.title} role at ${company} and wanted to reach out directly. ` +
        `${intro} with ${profile.years >= 1 ? `${years} of experience` : 'hands-on experience'}, mostly with ${fit.matched.slice(0, 4).join(', ') || skillText || profile.targetRole}.` +
        `\n\nIf it helps, I'm happy to share my resume here or have a quick call about the role.` + link + sign,
    },
    {
      kind: 'manager',
      title: `${plural(managerTitle)} at ${company}`,
      why: 'Likely hiring managers for this team. A short, specific note works best.',
      linkedin: linkedinPeople(`${company} ${managerTitle}`),
      google: googleXray(company, managerTitle),
      search: { company, role: managerTitle },
      note: fit200([
        `Hi ${firstName}, ${introEnd}`,
        `I'm applying for the ${role} role at ${company}.`,
        spent,
        'Would you be open to a short chat about the team?',
      ]),
      message:
        `Hi ${firstName},\n\n${introEnd} I came across the ${job.title} opening at ${company} and it lines up closely with what I do. ` +
        `${over} worked with ${fit.matched.slice(0, 3).join(', ') || skillText || 'this kind of work'}, and I'd like to bring that to your team.` +
        `\n\nWould you be open to a 15-minute conversation about what the team is working on? I've also applied through the careers page.` + link + sign,
    },
    {
      kind: 'peer',
      title: `Peers at ${company}`,
      why: `People working as ${role} can tell you about the work and may refer you.`,
      linkedin: linkedinPeople(`${company} ${role}`),
      google: googleXray(company, role),
      search: { company, role: role },
      note: fit200([
        `Hi ${firstName}, ${introEnd}`,
        `I'm applying for a ${role} role at ${company}.`,
        skillText ? `I work with ${skillText}.` : `I work ${asRole}.`,
        'Could I ask you a couple of questions about the team?',
      ]),
      message:
        `Hi ${firstName},\n\n${intro}, and I'm applying for the ${job.title} role at ${company}. I'd value a peer's view. ` +
        `What's the day-to-day like, and what does the team look for?` +
        `\n\nIf you think I'd be a good fit after a quick look at my background (${skillText || profile.targetRole}), I'd be grateful for a referral. No pressure at all.` + link + sign,
      referral: referral(''),
    },
  ]

  if (uni) {
    out.push({
      kind: 'alumni',
      title: `${uni} alumni at ${company}`,
      why: 'People from your college reply more often than strangers.',
      linkedin: linkedinPeople(`${company} ${uni}`),
      google: googleXray(company, uni),
      search: { company, role: uni },
      note: fit200([
        `Hi ${firstName}, fellow ${uni} grad here. ${introEnd}`,
        `I'm applying for the ${role} role at ${company}.`,
        'Would you have 10 minutes to tell me about the team?',
      ]),
      message:
        `Hi ${firstName},\n\nI saw you're at ${company}, and I'm a fellow ${uni} graduate. ` +
        `I'm applying for the ${job.title} role and would love to hear how you've found it there.` +
        `\n\n${skillText ? `I work with ${skillText}.` : `I work ${asRole}.`} If you think I'd fit, a referral would mean a lot.` + link + sign,
      referral: referral(` (we're both ${uni} alumni)`),
    })
  }
  return out
}

/** "Analytics Manager" -> "Analytics Managers"; leaves words already ending in s alone. */
function plural(t: string) { return /s$/i.test(t) ? t : /[^aeiou]y$/i.test(t) ? `${t.slice(0, -1)}ies` : `${t}s` }
