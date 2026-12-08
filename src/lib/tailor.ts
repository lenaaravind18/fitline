// Builds a version of the user's resume aimed at one job, from their own resume only.
// It keeps their sections, wording and order, and only changes emphasis: the most relevant
// bullets and skill groups go first. Nothing is invented.
import type { Job } from './jobs'
import type { Fit } from './match'
import type { Profile } from './parse'
import { extractSkills } from './skills'

export interface Entry { title: string; sub?: string; location?: string; dates?: string; bullets: string[] }
export type Block =
  | { kind: 'paragraph'; title: string; text: string }
  | { kind: 'entries'; title: string; entries: Entry[] }
  | { kind: 'rows'; title: string; rows: { label?: string; value: string }[] }
  | { kind: 'list'; title: string; items: string[] }

export interface TailoredResume {
  name: string
  headline: string
  contact: string[]
  sections: Block[]
  /** Skills from the post that the resume already shows. */
  matched: string[]
  /** Skills in the post but not in the resume: add them only if true. */
  keywordsToConsider: string[]
  /** Terms to highlight in the on-screen preview. */
  highlight: string[]
  /** How many bullet points moved up because they match the post. */
  moved: number
  fromFullText: boolean
}

const HEAD = /^(skills|technical skills|core skills|key skills|skills & tools|tech stack|technologies|tools|competencies|core competencies|experience|work experience|professional experience|employment|employment history|work history|education|academic|academics|qualifications|projects|personal projects|academic projects|key projects|certifications|certificates|licenses & certifications|achievements|awards|honors|honours|summary|profile|professional summary|objective|career objective|about|about me|languages|interests|hobbies|publications|internships?|volunteering|volunteer experience|activities|extracurricular activities|leadership)\s*:?$/i
const BULLET = /^[•\-*▪●◦‣–➢►✓]\s*/
const MON = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?'
const DATE_RANGE = new RegExp(`(?:${MON}\\s*)?(?:19|20)\\d{2}\\s*(?:-|–|—|to)\\s*(?:(?:${MON}\\s*)?(?:19|20)\\d{2}|present|current|now|till date|ongoing)`, 'i')
const ONE_DATE = new RegExp(`^(?:${MON}\\s*)?(?:19|20)\\d{2}$`, 'i')
const LOCATION = /^(remote|hybrid|on-?site|[A-Z][a-zA-Z.]+(?:\s[A-Z][a-zA-Z.]+)?,\s*[A-Z][a-zA-Z.]+(?:\s[A-Z][a-zA-Z.]+)?)$/
const CONTACT = /@|\+?\d[\d\s-]{8,}|linkedin|github|portfolio|behance|dribbble|https?:\/\/|www\.|\.(com|io|tech|me|in|dev|design)\b/i

type Kind = Block['kind']
function kindOf(key: string): Kind {
  if (/summary|profile|objective|about/.test(key)) return 'paragraph'
  if (/skill|tech|tool|competenc/.test(key)) return 'rows'
  if (/experience|employment|work|internship|project|education|academic|qualification|leadership|volunteer/.test(key)) return 'entries'
  return 'list'
}

const titleCase = (s: string) => s.toLowerCase().replace(/(^|\s|&)\w/g, (c) => c.toUpperCase()).replace(/\bAnd\b/g, 'and')
const clean = (s: string) => s.replace(/\t+/g, ' ').replace(/\s+/g, ' ').trim()
const stripDot = (s: string) => s.replace(/^[·|•,–—-]\s*/, '').replace(/\s*[·|,–—-]$/, '').trim()

/** Joins a wrapped line onto the previous text. "persona-" + "based" → "persona-based". */
function join(a: string, b: string) {
  return /[a-z]-$/i.test(a) && /^[a-z]/.test(b) ? a + b : `${a} ${b}`
}

/** "Senior Designer ⇥ · Kebs.ai ⇥ Chennai, India" or "Senior Designer | Kebs.ai | 2022 – Present" → parts. */
function parseHeading(line: string): Omit<Entry, 'bullets'> {
  let rest = line
  let dates: string | undefined
  let location: string | undefined
  const d = rest.match(DATE_RANGE)
  if (d) { dates = d[0].replace(/\s*(-|–|—|to)\s*/i, ' – '); rest = rest.replace(d[0], '') }
  let parts = rest.split('\t').map(stripDot).filter(Boolean)
  if (parts.length === 1) parts = parts[0].split(/\s+[|·—–]\s+|\s+at\s+|\s@\s/).map(stripDot).filter(Boolean)
  // A trailing "City, Country" (or Remote) is the location.
  const last = parts[parts.length - 1]
  if (parts.length > 1 && last && LOCATION.test(last)) { location = last; parts = parts.slice(0, -1) }
  else if (parts.length) {
    const m = parts[parts.length - 1].match(/\s([A-Z][a-zA-Z.]+(?:\s[A-Z][a-zA-Z.]+)?,\s*(?:India|USA|UK|[A-Z]{2}|[A-Z][a-z]+))$/)
    if (m) { location = m[1]; parts[parts.length - 1] = parts[parts.length - 1].slice(0, -m[0].length).trim() }
  }
  const [title = '', ...sub] = parts
  return { title: clean(title), sub: sub.length ? clean(sub.join(' · ')) : undefined, location, dates }
}

const isDateOnly = (l: string) => {
  const r = l.replace(DATE_RANGE, '').replace(/[\t·|,()]/g, '').trim()
  return (DATE_RANGE.test(l) || ONE_DATE.test(l.trim())) && (r.length < 3 || LOCATION.test(r))
}

function parseEntries(lines: string[]): Entry[] {
  const out: Entry[] = []
  for (const raw of lines) {
    const isBullet = BULLET.test(raw)
    const text = clean(raw.replace(BULLET, ''))
    const cur = out[out.length - 1]
    const lastB = cur?.bullets[cur.bullets.length - 1]

    if (isBullet && cur) { cur.bullets.push(text); continue }
    if (cur && isDateOnly(raw)) {
      const d = raw.match(DATE_RANGE)?.[0] || raw.trim()
      if (!cur.dates) cur.dates = clean(d).replace(/\s*(-|–|—|to)\s*/i, ' – ')
      const loc = clean(raw.replace(d, '').replace(/[\t·|]/g, ' '))
      if (loc && !cur.location && LOCATION.test(loc)) cur.location = loc
      continue
    }
    // Wrapped bullet text: the bullet hasn't finished its sentence, or this line starts mid-sentence.
    if (lastB !== undefined && !raw.includes('\t') && (!/[.!?:)]$/.test(lastB) || /^[a-z(—–&,]/.test(text))) {
      cur.bullets[cur.bullets.length - 1] = join(lastB, text)
      continue
    }
    // A long, tab-free line right under a heading is a description paragraph.
    if (cur && !cur.bullets.length && !raw.includes('\t') && text.length > 95) { cur.bullets.push(text); continue }
    if (cur && !cur.bullets.length && !cur.sub && !raw.includes('\t') && text.length < 70 && !DATE_RANGE.test(raw) && !/[.]$/.test(text)) {
      cur.sub = text // company on its own line
      continue
    }
    out.push({ ...parseHeading(raw), bullets: [] })
  }
  return out.filter((e) => e.title || e.bullets.length)
}

function parseRows(lines: string[]) {
  const rows: { label?: string; value: string }[] = []
  for (const raw of lines) {
    const tab = raw.indexOf('\t')
    const colon = raw.match(/^([A-Za-z][\w &/+-]{1,30}):\s+(.+)$/)
    if (tab > 0 && tab < 40) rows.push({ label: clean(raw.slice(0, tab)), value: clean(raw.slice(tab + 1).replace(BULLET, '')) })
    else if (colon) rows.push({ label: colon[1].trim(), value: clean(colon[2]) })
    else if (rows.length && (/[,/-]$/.test(rows[rows.length - 1].value) || /^[a-z(]/.test(raw.trim()) || !rows[rows.length - 1].label)) {
      rows[rows.length - 1].value = join(rows[rows.length - 1].value, clean(raw.replace(BULLET, '')))
    } else rows.push({ value: clean(raw.replace(BULLET, '')) })
  }
  return rows
}

function parseList(lines: string[]) {
  const items: string[] = []
  for (const raw of lines) {
    const text = clean(raw.replace(BULLET, ''))
    const last = items[items.length - 1]
    if (BULLET.test(raw) || last === undefined || (/[.!?]$/.test(last) && /^[A-Z0-9]/.test(text))) items.push(text)
    else items[items.length - 1] = join(last, text)
  }
  return items
}

export function readResume(text: string) {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/[  ]+/g, ' ').trim()).filter(Boolean)
  const secs: { key: string; title: string; lines: string[] }[] = [{ key: 'header', title: '', lines: [] }]
  for (const ln of lines) {
    const h = clean(ln).replace(/[^a-z &]/gi, '').trim()
    if (ln.length < 45 && HEAD.test(h)) secs.push({ key: h.toLowerCase(), title: titleCase(h), lines: [] })
    else secs[secs.length - 1].lines.push(ln)
  }
  const header = secs[0].lines
  const blocks: Block[] = []
  for (const s of secs.slice(1)) {
    if (!s.lines.length) continue
    const k = kindOf(s.key)
    if (k === 'paragraph') blocks.push({ kind: k, title: s.title, text: s.lines.map(clean).reduce(join) })
    else if (k === 'entries') blocks.push({ kind: k, title: s.title, entries: parseEntries(s.lines) })
    else if (k === 'rows') blocks.push({ kind: k, title: s.title, rows: parseRows(s.lines) })
    else blocks.push({ kind: k, title: s.title, items: parseList(s.lines) })
  }
  // Some PDFs store a skills row out of order, so it lands under another heading:
  // "Design ⇥ UX/UI design, interaction design, …" with no dates. Move it back to Skills.
  const skills = blocks.find((b): b is Extract<Block, { kind: 'rows' }> => b.kind === 'rows')
  if (skills) {
    for (const b of blocks) {
      if (b.kind !== 'entries') continue
      const keep: Entry[] = []
      let moved = false
      for (const e of b.entries) {
        const stray = !e.dates && !e.bullets.length && !e.location
        if (stray && e.sub && e.title.length < 32 && (e.sub.match(/,/g) || []).length >= 2) {
          skills.rows.push({ label: e.title, value: e.sub })
          moved = true
        } else if (moved && stray && !e.sub && /^[a-z]/.test(e.title)) {
          const prev = skills.rows[skills.rows.length - 1]
          prev.value = join(prev.value, e.title) // the wrapped end of the moved row
        } else {
          keep.push(e)
          moved = false
        }
      }
      b.entries = keep
    }
  }
  return { header, blocks }
}

/* ---------- Tailoring ---------- */

const STOP = new Set('a an the and or of to in for with on at by from as is are be we you our your this that will can who what about into across using work team teams role job experience years year strong ability skills good great new help build building looking join plus must have has including within based more than'.split(' '))

function jobTerms(job: Job, jobText: string) {
  const skills = [...extractSkills(`${job.title}\n${jobText}`, true)]
  const words = new Map<string, number>()
  for (const w of `${job.title} ${job.title} ${jobText}`.toLowerCase().match(/[a-z][a-z+#.-]{3,}/g) || []) {
    if (!STOP.has(w)) words.set(w, (words.get(w) || 0) + 1)
  }
  return { skills, words: [...words].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([w]) => w) }
}

function score(line: string, skills: string[], words: string[]) {
  const l = line.toLowerCase()
  let s = 0
  for (const k of skills) if (l.includes(k.toLowerCase())) s += 3
  for (const w of words) if (l.includes(w)) s += 1
  return s
}

function rank<T>(items: T[], text: (t: T) => string, skills: string[], words: string[]) {
  return items.map((t, i) => ({ t, i, s: score(text(t), skills, words) })).sort((a, b) => b.s - a.s || a.i - b.i)
}

export function tailorResume(profile: Profile, job: Job, fit: Fit, jobText: string): TailoredResume {
  const { skills: jdSkills, words } = jobTerms(job, jobText)
  const mine = new Set(profile.skills)
  const matched = [...new Set([...fit.matched, ...jdSkills.filter((s) => mine.has(s))])]
  const keywordsToConsider = [...new Set([...fit.missing, ...jdSkills.filter((s) => !mine.has(s))])].slice(0, 8)
  let moved = 0

  if (!profile.resumeText) return fromProfile(profile, job, matched, keywordsToConsider)

  const { header, blocks } = readResume(profile.resumeText)
  const sections = blocks.map((b): Block => {
    if (b.kind === 'entries') {
      return {
        ...b,
        entries: b.entries.map((e) => {
          const r = rank(e.bullets, (x) => x, matched, words)
          moved += r.filter((x, i) => x.i !== i && x.i > i).length
          return { ...e, bullets: r.map((x) => x.t) }
        }),
      }
    }
    if (b.kind === 'rows') return { ...b, rows: rank(b.rows, (r) => `${r.label} ${r.value}`, matched, words).map((x) => x.t) }
    return b
  })
  if (!sections.some((b) => b.kind === 'paragraph')) sections.unshift({ kind: 'paragraph', title: 'Summary', text: writeSummary(profile, job, matched) })

  const nameIdx = header.findIndex((l) => clean(l).toLowerCase() === profile.name.toLowerCase())
  const top = header.slice(nameIdx >= 0 ? nameIdx + 1 : 1)
  const headline = top[0] && !CONTACT.test(top[0]) ? clean(top[0].replace(/\t·?\t?/g, ' · ')) : [profile.targetRole, profile.location].filter(Boolean).join(' · ')
  const contact = top.slice(top[0] && !CONTACT.test(top[0]) ? 1 : 0).map((l) => clean(l.replace(/\t*·\t*|\t+/g, ' · ')))

  return {
    name: nameIdx >= 0 ? clean(header[nameIdx]) : profile.name,
    headline,
    contact,
    sections,
    matched,
    keywordsToConsider,
    highlight: matched,
    moved,
    fromFullText: true,
  }
}

function writeSummary(profile: Profile, job: Job, matched: string[]) {
  const n = Math.round(profile.years)
  const lead = matched.slice(0, 4)
  const list = lead.length <= 1 ? lead.join('') : `${lead.slice(0, -1).join(', ')} and ${lead[lead.length - 1]}`
  return `${profile.targetRole || job.title} with ${profile.years >= 1 ? `${n}+ years of experience` : 'hands-on experience'}${list ? ` in ${list}` : ''}.`
}

function fromProfile(profile: Profile, job: Job, matched: string[], keywordsToConsider: string[]): TailoredResume {
  const other = profile.skills.filter((s) => !matched.includes(s))
  const sections: Block[] = [
    { kind: 'paragraph', title: 'Summary', text: writeSummary(profile, job, matched) },
    { kind: 'rows', title: 'Skills', rows: [matched.length ? { label: 'Relevant', value: matched.join(', ') } : null, other.length ? { label: 'Also', value: other.join(', ') } : null].filter(Boolean) as { label: string; value: string }[] },
  ]
  if (profile.experience.length) sections.push({ kind: 'entries', title: 'Experience', entries: profile.experience.map((e) => ({ title: e.title, sub: e.company, dates: e.from || e.to ? `${e.from || ''} – ${e.to || ''}` : undefined, bullets: [] })) })
  if (profile.education.length) sections.push({ kind: 'list', title: 'Education', items: profile.education })
  return { name: profile.name, headline: [profile.targetRole, profile.location].filter(Boolean).join(' · '), contact: [], sections, matched, keywordsToConsider, highlight: matched, moved: 0, fromFullText: false }
}

/** Plain text, for pasting into an application form. */
export function resumeToText(r: TailoredResume) {
  const out: string[] = [r.name, r.headline, ...r.contact]
  for (const b of r.sections) {
    out.push('', b.title.toUpperCase())
    if (b.kind === 'paragraph') out.push(b.text)
    if (b.kind === 'list') out.push(...b.items.map((i) => `• ${i}`))
    if (b.kind === 'rows') out.push(...b.rows.map((x) => (x.label ? `${x.label}: ${x.value}` : x.value)))
    if (b.kind === 'entries') {
      for (const e of b.entries) {
        out.push([[e.title, e.sub].filter(Boolean).join(' · '), e.location, e.dates].filter(Boolean).join('  |  '))
        out.push(...e.bullets.map((x) => `• ${x}`))
      }
    }
  }
  return out.join('\n').trim()
}

// ---- Rewrite: tighter wording for the same facts ----
// Rules, run on the device: stronger opening verbs, past tense, no filler. Facts, numbers and names stay as they are.

const OPENERS: [RegExp, string][] = [
  [/^(was |am |been )?responsible for (the )?(\w+ing)\b/i, '$3'],
  [/^(was |am |been )?responsible for\b/i, 'Owned'],
  [/^(was )?involved in\b/i, 'Contributed to'],
  [/^(have )?worked (closely )?(on|in)\b/i, 'Delivered'],
  [/^worked with\b/i, 'Partnered with'],
  [/^helped (to )?/i, 'Helped '],
  [/^assisted (in|with)\b/i, 'Supported'],
  [/^participated in\b/i, 'Contributed to'],
  [/^took part in\b/i, 'Contributed to'],
  [/^handled\b/i, 'Managed'],
  [/^did\b/i, 'Delivered'],
  [/^made\b/i, 'Created'],
  [/^got\b/i, 'Earned'],
  [/^tasked with\b/i, 'Led'],
  [/^in charge of\b/i, 'Led'],
]

const ING: Record<string, string> = {
  designing: 'Designed', developing: 'Developed', building: 'Built', creating: 'Created', leading: 'Led', managing: 'Managed',
  conducting: 'Conducted', collaborating: 'Collaborated', working: 'Worked', running: 'Ran', defining: 'Defined', driving: 'Drove',
  implementing: 'Implemented', improving: 'Improved', maintaining: 'Maintained', mentoring: 'Mentored', planning: 'Planned',
  writing: 'Wrote', analyzing: 'Analyzed', analysing: 'Analysed', delivering: 'Delivered', establishing: 'Established',
  launching: 'Launched', owning: 'Owned', partnering: 'Partnered', prototyping: 'Prototyped', researching: 'Researched',
  shipping: 'Shipped', supporting: 'Supported', testing: 'Tested', translating: 'Translated', facilitating: 'Facilitated',
  redesigning: 'Redesigned', streamlining: 'Streamlined', optimizing: 'Optimized', optimising: 'Optimised',
}

const FILLER: [RegExp, string][] = [
  [/\bin order to\b/gi, 'to'],
  [/\b(successfully|effectively|efficiently) /gi, ''],
  [/\ba (wide )?(variety|range|number) of\b/gi, 'multiple'],
  [/\bvarious\b/gi, 'multiple'],
  [/\butili[sz](e|ed|ing)\b/gi, (m: string) => m.toLowerCase().startsWith('utilize') || m.toLowerCase().startsWith('utilise') ? 'use' : /ed$/i.test(m) ? 'used' : 'using'] as unknown as [RegExp, string],
  [/\bon a daily basis\b/gi, 'daily'],
  [/\bat this point in time\b/gi, 'now'],
  [/\bdue to the fact that\b/gi, 'because'],
  [/\bwith the help of\b/gi, 'with'],
  [/\s{2,}/g, ' '],
]

function rewriteBullet(b: string): string {
  let s = b.trim().replace(/^[-•*·]\s*/, '')
  for (const [re, to] of OPENERS) if (re.test(s)) { s = s.replace(re, to); break }
  const first = s.match(/^(\w+ing)\b/)
  if (first && ING[first[1].toLowerCase()]) s = ING[first[1].toLowerCase()] + s.slice(first[1].length)
  for (const [re, to] of FILLER) s = s.replace(re, to as string)
  s = s.replace(/^(I|We) /, '').trim()
  s = s.charAt(0).toUpperCase() + s.slice(1)
  return s.replace(/\s+([,.;])/g, '$1').replace(/\.$/, '')
}

/** Same resume, same facts, tighter wording. Returns how many points changed. */
export function rewriteResume(r: TailoredResume): { resume: TailoredResume; changed: number } {
  let changed = 0
  const fix = (b: string) => {
    const n = rewriteBullet(b)
    if (n.replace(/\.$/, '') !== b.trim().replace(/^[-•*·]\s*/, '').replace(/\.$/, '')) changed++
    return n
  }
  const sections = r.sections.map((blk): Block => {
    if (blk.kind === 'entries') return { ...blk, entries: blk.entries.map((e) => ({ ...e, bullets: e.bullets.map(fix) })) }
    if (blk.kind === 'list' && !/skill|tool|language|interest|certif/i.test(blk.title)) return { ...blk, items: blk.items.map(fix) }
    if (blk.kind === 'paragraph') {
      let t = blk.text
      for (const [re, to] of FILLER) t = t.replace(re, to as string)
      if (t !== blk.text) changed++
      return { ...blk, text: t }
    }
    return blk
  })
  return { resume: { ...r, sections }, changed }
}
