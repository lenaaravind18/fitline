// Scout: the nxtrole job agent. Everything here runs on the device, with no AI service and no cost.
// It reads what you type, works out what you want, and answers from your resume, the live job feed
// and your tracker. Applying is a guided chat, like Naukri's: one question at a time, answers kept.
import { useSyncExternalStore } from 'react'
import type { Answers } from './apply'
import { CITIES, CITY_LABELS, inCity } from './city'
import { buildDigest } from './digest'
import { inYears } from './experience'
import { isFresh, onTrack, type Ranked } from './match'
import type { Profile } from './parse'
import { norm } from './skills'
import type { Tracked } from './store'

// ---------- Chat model ----------
export type Card =
  | { type: 'jobs'; ids: string[]; total: number; q?: string }
  | { type: 'apply'; jobId: string }
  | { type: 'gaps'; items: [string, number][]; of: number }
  | { type: 'followups'; ids: string[] }
  | { type: 'market'; companies: [string, number][]; cities: [string, number][] }
  | { type: 'prep'; jobId: string; questions: string[] }
  | { type: 'contacts'; jobId: string }
  | { type: 'letter'; jobId: string }
  | { type: 'shortlist'; ids: string[] }

export interface Msg {
  role: 'user' | 'ai'
  text: string
  steps?: string[]
  card?: Card
  /** Tappable replies under the last answer. */
  follow?: string[]
  fb?: 1 | -1 | 0
  thoughtMs?: number
}

export type ApplyStage = 'notice' | 'current' | 'expected' | 'relocate' | 'review'
export interface ApplyFlow { jobId: string; stage: ApplyStage }

export interface Chat { id: string; title: string; ts: number; msgs: Msg[]; apply?: ApplyFlow; lastJobs?: string[]; focus?: string }

// ---------- Storage ----------
const KEY = 'fitline.scout.v1'
interface State { chats: Chat[]; active: string | null }
const listeners = new Set<() => void>()
let state: State | undefined
const read = (): State => {
  if (state) return state
  try { state = JSON.parse(localStorage.getItem(KEY) || '') } catch { /* first run */ }
  if (!state || !Array.isArray(state.chats)) state = { chats: [], active: null }
  return state
}
export function saveScout(next: State) {
  state = { chats: next.chats.slice(0, 30), active: next.active }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage full or private mode */ }
  listeners.forEach((l) => l())
}
export const useScout = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, read, read)
export const uid = () => Math.random().toString(36).slice(2, 10)

// ---------- Context the agent reads ----------
export interface Ctx {
  profile: Profile
  ranked: Ranked[]
  tracked: Record<string, Tracked>
  answers: Answers
  lastVisit: number
  chat: Chat
}

export interface Reply extends Omit<Msg, 'role'> {
  /** Changes to the chat that come with this reply (start or move an apply flow, remember jobs shown). */
  patch?: Partial<Chat>
  /** Answers to keep for next time. */
  save?: Partial<Answers>
}

const first = (p: Profile) => (p.name && p.name !== 'You' ? p.name.split(' ')[0] : 'there')
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
const DAY = 86400000
const isNew = (r: Ranked, since: number) => isFresh(r.job, since)
const mine = (c: Ctx) => c.ranked.filter((r) => onTrack(r.fit))

export const STARTERS = [
  "What's new for me today?",
  'Shortlist my top matches',
  'Remote design roles posted this week',
  'Design roles for 2–4 years experience',
  'Senior roles in Bengaluru above 80% fit',
  'Which skills should I learn next?',
  'Who should I follow up with?',
  "Who's hiring people like me?",
]

// ---------- Understanding the message ----------
const ORDINALS: Record<string, number> = { first: 0, '1st': 0, one: 0, second: 1, '2nd': 1, two: 1, third: 2, '3rd': 2, three: 2, fourth: 3, '4th': 3, fifth: 4, '5th': 4, top: 0 }
const FILLER = new Set(['show', 'me', 'find', 'any', 'some', 'jobs', 'job', 'roles', 'role', 'openings', 'opening', 'positions', 'position', 'in', 'at', 'for', 'with', 'the', 'a', 'an', 'and', 'or', 'of', 'to', 'on', 'my', 'i', 'want', 'need', 'looking', 'look', 'please', 'can', 'you', 'get', 'list', 'that', 'which', 'are', 'is', 'posted', 'this', 'week', 'today', 'new', 'latest', 'recent', 'remote', 'hybrid', 'onsite', 'wfh', 'work', 'from', 'home', 'above', 'over', 'fit', 'match', 'matches', 'matching', 'best', 'top', 'strong', 'good', 'senior', 'lead', 'junior', 'entry', 'level', 'fresher', 'like', 'similar', 'more', 'other', 'all', 'only', 'near', 'city', 'india', 'past', 'last', 'days', 'day', 'hours', 'than', 'percent', 'hiring', 'what', 'whats', "what's", 'there', 'month', 'months', 'year', 'field', 'domain', 'area', 'need', 'needs', 'ask', 'asks', 'require', 'requires', 'open', 'openings', 'vacancy', 'vacancies', 'currently', 'right', 'now', 'available', 'good', 'nice', 'years', 'year', 'yrs', 'yr', 'experience', 'exp', 'fresher', 'freshers'])

/** The job a message is about: "the first one", a company or title named in it, or the job in focus. */
function jobFrom(text: string, c: Ctx): Ranked | undefined {
  const t = norm(text)
  // Positions stay as Scout showed them, even after you hide one of the roles.
  const at = (c.chat.lastJobs || []).map((id) => c.ranked.find((r) => r.job.id === id))
  const shown = at.filter(Boolean) as Ranked[]
  for (const [w, i] of Object.entries(ORDINALS)) if (new RegExp(`\\b${w}\\b`).test(t) && at[i]) return at[i]
  const n = t.match(/\b#?([1-9])\b/)
  if (n && at[+n[1] - 1] && /\b(apply|number|no|#)\b/.test(t)) return at[+n[1] - 1]
  const pool = shown.concat(c.ranked)
  const byCompany = pool.find((r) => r.job.company.length > 2 && t.includes(norm(r.job.company)))
  if (byCompany) return byCompany
  if (c.chat.focus) return c.ranked.find((r) => r.job.id === c.chat.focus)
  return shown[0]
}

interface Query { years?: [number, number]; city?: string; remote?: boolean; days?: number; level?: 'senior' | 'entry'; minFit?: number; company?: string; words: string[] }

function parseQuery(text: string, c: Ctx): Query {
  const t = text.toLowerCase()
  const q: Query = { words: [] }
  for (const [k, re] of Object.entries(CITIES)) if (k !== 'any' && k !== 'remote' && re.test(t)) { q.city = k; break }
  if (/\b(remote|wfh|work from home)\b/.test(t)) q.remote = true
  if (/\b(today|24 ?h|last day)\b/.test(t)) q.days = 1
  else if (/\b(this week|past week|last week|7 days|new|latest|recent)\b/.test(t)) q.days = 7
  else if (/\b(this month|30 days)\b/.test(t)) q.days = 30
  if (/\b(senior|lead|principal|staff|manager)\b/.test(t)) q.level = 'senior'
  else if (/\b(entry|junior|fresher|intern|graduate)\b/.test(t)) q.level = 'entry'
  // "0-2 years", "2 to 4 yrs", "8+ years", "fresher"
  const yr = t.match(/(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*(?:years?|yrs?)/) || t.match(/(\d{1,2})\s*\+\s*(?:years?|yrs?)/)
  if (yr) q.years = yr[2] ? [+yr[1], +yr[2]] : [+yr[1], 40]
  else if (/\b(fresher|freshers)\b/.test(t)) q.years = [0, 1]
  const pct = t.replace(/(\d{1,2})\s*\+\s*(?:years?|yrs?)/, '').match(/(\d{2})\s*(%|percent|\+)/)
  if (pct) q.minFit = +pct[1]
  else if (/\b(best|strong|top|good)\b/.test(t)) q.minFit = c.profile.minFit
  const company = [...new Set(c.ranked.map((r) => r.job.company))].find((n) => n.length > 2 && new RegExp(`\\b${n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(t))
  if (company) q.company = company
  const cityWords = new Set(Object.values(CITY_LABELS).flatMap((l) => norm(l).split(' ')))
  q.words = norm(text).split(' ').filter((w) => w.length > 1 && !FILLER.has(w) && !cityWords.has(w) && !/^[\d+\-–.%]+$/.test(w) && !(company && norm(company).split(' ').includes(w)))
  // "Remote Data Analyst roles" for a Data Analyst means "remote roles in my field", the same set the
  // Jobs page shows, not a literal title match (which would drop Business Analyst, BI Analyst and so on).
  const roleWords = new Set(norm(c.profile.targetRole || '').split(' ').filter(Boolean))
  if (q.words.length && q.words.every((w) => roleWords.has(w))) q.words = []
  return q
}

function search(q: Query, c: Ctx): Ranked[] {
  const now = Date.now()
  const base = q.words.length || q.company ? c.ranked : mine(c)
  return base.filter(({ job, fit }) => {
    if (q.city && !inCity(job, q.city)) return false
    if (q.remote && !job.remote) return false
    if (q.days && now - +new Date(job.postedAt || job.firstSeen) > q.days * DAY) return false
    if (q.level === 'senior' && !['Senior', 'Lead', 'Manager'].includes(job.seniority)) return false
    if (q.level === 'entry' && !(['Intern', 'Entry'].includes(job.seniority) || (job.expMin ?? 9) <= 2)) return false
    if (q.minFit && fit.overall < q.minFit) return false
    if (q.years && !inYears(job, q.years)) return false
    if (q.company && job.company !== q.company) return false
    if (q.words.length) {
      const hay = norm(`${job.title} ${job.company} ${job.department || ''} ${job.skills.join(' ')}`)
      if (!q.words.every((w) => hay.includes(w))) return false
    }
    return true
  })
}

function describe(q: Query) {
  const bits = [
    q.level === 'senior' ? 'senior' : q.level === 'entry' ? 'entry-level' : '',
    q.words.length ? `${q.words.join(' ')} roles` : 'roles in your field',
    q.company ? `at ${q.company}` : '',
    q.remote ? 'that are remote' : '',
    q.city ? `in ${CITY_LABELS[q.city]}` : '',
    q.days === 1 ? 'posted today' : q.days === 7 ? 'posted this week' : q.days === 30 ? 'posted this month' : '',
    q.minFit ? `at ${q.minFit}%+ fit` : '',
    q.years ? (q.years[1] >= 40 ? `asking ${q.years[0]}+ years` : `asking ${q.years[0]}–${q.years[1]} years`) : '',
  ]
  return bits.filter(Boolean).join(' ')
}

// ---------- The apply flow ----------
const NOTICE = ['Immediate', '15 days', '30 days', '60 days', '90 days']
const QUESTIONS: Record<Exclude<ApplyStage, 'review'>, { key: keyof Answers; ask: (r: Ranked) => string; chips: (r: Ranked) => string[] }> = {
  notice: { key: 'noticePeriod', ask: () => "What's your notice period?", chips: () => NOTICE },
  current: { key: 'currentSalary', ask: () => "What's your current CTC? Type it like **12 LPA**. It stays on this device.", chips: () => ['Prefer not to say'] },
  expected: { key: 'expectedSalary', ask: () => 'And your expected CTC?', chips: () => ['Negotiable', 'As per company norms'] },
  relocate: { key: 'relocate', ask: (r) => (r.job.remote ? 'This one is remote. Are you set up to work remotely?' : `Are you open to working from **${r.job.location.split(/[·,]/)[0].trim()}**?`), chips: () => ['Yes', 'No', 'Open to hybrid'] },
}
const ORDER: ApplyStage[] = ['notice', 'current', 'expected', 'relocate', 'review']

/** The next question that has no saved answer yet; 'review' when everything is known. */
function nextStage(from: number, answers: Answers): ApplyStage {
  for (let i = from; i < ORDER.length; i++) {
    const s = ORDER[i]
    if (s === 'review') return s
    if (!answers[QUESTIONS[s].key]) return s
  }
  return 'review'
}

/** Scout asking one apply question (or showing the review), e.g. when you tap Change on a detail. */
export function askFor(stage: ApplyStage, r: Ranked, flow: ApplyFlow): Reply { return askStage(stage, r, flow) }

function askStage(stage: ApplyStage, r: Ranked, flow: ApplyFlow, lead = ''): Reply {
  if (stage === 'review') {
    return {
      text: `${lead}Everything's ready for **${r.job.title}** at **${r.job.company}**. Check the details below, then apply. I've filled in what the form will ask for.`,
      card: { type: 'apply', jobId: r.job.id },
      patch: { apply: { ...flow, stage }, focus: r.job.id },
      follow: ['Show the cover letter', 'Who should I contact there?', 'Prep me for this interview'],
      steps: ['Matching your resume to the job', 'Filling the form details from your resume', 'Writing a short cover letter'],
    }
  }
  const q = QUESTIONS[stage]
  return {
    text: `${lead}${q.ask(r)}`,
    card: { type: 'apply', jobId: r.job.id },
    patch: { apply: { ...flow, stage }, focus: r.job.id },
    follow: q.chips(r),
  }
}

function startApply(r: Ranked, c: Ctx): Reply {
  const flow: ApplyFlow = { jobId: r.job.id, stage: 'notice' }
  const stage = nextStage(0, c.answers)
  const known = ORDER.slice(0, 4).filter((s) => c.answers[QUESTIONS[s as Exclude<ApplyStage, 'review'>].key]).length
  const lead = `Let's apply to **${r.job.title}** at **${r.job.company}**. You're a **${r.fit.overall}%** fit${r.fit.matched.length ? `, strongest on ${r.fit.matched.slice(0, 3).join(', ')}` : ''}.\n\n${known ? `I'm reusing ${plural(known, 'answer')} you gave before. ` : 'I need a few details the form will ask for. '}`
  const reply = askStage(stage, r, flow, lead)
  reply.steps = ['Reading the job post', `Comparing it with your ${c.profile.skills.length} skills`, 'Preparing the application']
  return reply
}

function continueApply(text: string, c: Ctx): Reply | null {
  const flow = c.chat.apply
  if (!flow || flow.stage === 'review') return null
  const r = c.ranked.find((x) => x.job.id === flow.jobId)
  if (!r) return { text: "That role isn't listed any more, so I've stopped this application.", patch: { apply: undefined } }
  if (/^(cancel|stop|never ?mind|not now|skip this)/i.test(text.trim())) return { text: `Stopped. Nothing was sent to ${r.job.company}. Your answers so far are saved for next time.`, patch: { apply: undefined }, follow: ["What's new for me today?"] }
  // A different request in the middle: let the normal flow answer it.
  if (/\?$/.test(text.trim()) && text.length > 30) return null
  const stage = flow.stage as Exclude<ApplyStage, 'review'>
  const key = QUESTIONS[stage].key
  let value = text.trim().slice(0, 60)
  if (stage === 'current' || stage === 'expected') {
    const m = value.match(/(\d+(?:\.\d+)?)\s*(l|lpa|lakh|lakhs|lac)?/i)
    if (m && !/negotiable|norms|prefer/i.test(value)) value = `${m[1]} LPA`
  }
  const answers = { ...c.answers, [key]: value }
  const next = nextStage(ORDER.indexOf(stage) + 1, answers)
  const reply = askStage(next, r, flow, next === 'review' ? 'Got it. ' : 'Noted. ')
  reply.save = { [key]: value }
  return reply
}

// ---------- Answers ----------
function brief(c: Ctx): Reply {
  const m = mine(c)
  const since = Math.min(c.lastVisit || Date.now() - DAY, Date.now() - DAY)
  const fresh = m.filter((r) => isNew(r, since))
  const strong = m.filter((r) => r.fit.overall >= c.profile.minFit)
  const due = followups(c)
  const top = (fresh.length ? fresh : strong).slice(0, 4)
  const lines = [
    `Here's your brief, ${first(c.profile)}.`,
    '',
    `- **${fresh.length}** new ${fresh.length === 1 ? 'role fits' : 'roles fit'} you since you last looked`,
    `- **${strong.length}** strong matches at ${c.profile.minFit}%+ fit, out of ${m.length} roles in your field`,
    due.length ? `- **${plural(due.length, 'application')}** ${due.length === 1 ? 'is' : 'are'} due a follow-up` : '- No follow-ups due',
    '',
    top.length ? 'The best of them:' : "Nothing new above your bar yet. I'll keep checking.",
  ]
  return {
    text: lines.join('\n'),
    card: top.length ? { type: 'jobs', ids: top.map((r) => r.job.id), total: fresh.length || strong.length } : undefined,
    patch: { lastJobs: top.map((r) => r.job.id) },
    follow: [top[0] ? 'Shortlist my top matches' : 'Show remote roles', top[0] ? 'Apply to the first one' : "Who's hiring people like me?", due.length ? 'Who should I follow up with?' : 'Which skills should I learn next?'],
    steps: ['Checking every careers page for new roles', `Scoring them against your resume`, 'Looking at your applications'],
  }
}

/** Scout picks the roles worth applying to; you tick the ones to keep and they're saved, ready to apply. */
function shortlist(c: Ctx): Reply {
  const d = buildDigest(c.ranked, c.profile, c.tracked, c.lastVisit, [])
  if (!d.picks.length) return { text: `Nothing open is above your ${c.profile.minFit}% bar right now, so there's nothing to shortlist. Lower your minimum fit in your profile, or ask me again tomorrow.`, follow: ["What's new for me today?", 'Which skills should I learn next?'] }
  const n = d.picks.length
  const lead = d.picksAreNew ? `**${n}** new ${n === 1 ? 'role clears' : 'roles clear'}` : `Nothing new today, but these **${n}** open ${n === 1 ? 'role clears' : 'roles clear'}`
  return {
    text: `${lead} your ${c.profile.minFit}% bar. ${n === 1 ? "I've ticked it." : `I've ticked the top ${Math.min(5, n)}.`} Untick any you don't want, then tap **Shortlist**: I'll save them to My jobs with a tailored resume, cover letter and form answers ready for each. Nothing is sent until you apply.`,
    card: { type: 'shortlist', ids: d.picks.map((r) => r.job.id) },
    patch: { lastJobs: d.picks.slice(0, 5).map((r) => r.job.id) },
    follow: ['Apply to the first one', 'Who should I follow up with?'],
    steps: ['Checking every careers page for new roles', `Keeping roles at ${c.profile.minFit}%+ fit you haven't saved`, 'Ranking them by fit'],
  }
}

function followups(c: Ctx) {
  return Object.values(c.tracked)
    .filter((t) => (t.stage === 'Applied' && Date.now() - +new Date(t.updatedAt) > 7 * DAY) || (t.stage === 'Interview' && Date.now() - +new Date(t.updatedAt) < 3 * DAY))
    .sort((a, b) => +new Date(a.updatedAt) - +new Date(b.updatedAt))
}

function gaps(c: Ctx): Reply {
  const top = mine(c).slice(0, 30)
  const count = new Map<string, number>()
  for (const r of top) for (const s of r.fit.missing) count.set(s, (count.get(s) || 0) + 1)
  const items = [...count.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 6)
  if (!items.length) return { text: `Your skills already cover what your top ${top.length} roles ask for. Nothing stands out to learn right now.`, follow: ["What's new for me today?"] }
  return {
    text: `I looked at your top **${top.length}** roles as a ${c.profile.targetRole || 'candidate'}. These skills come up most that aren't on your resume yet. If you already have one, tap **Add** and your scores update.`,
    card: { type: 'gaps', items, of: top.length },
    follow: [`How do I learn ${items[0][0]}?`, 'Show roles that need ' + items[0][0]],
    steps: [`Reading your top ${top.length} matches`, 'Counting skills you don\'t list yet', 'Ranking them by how often they come up'],
  }
}

function market(c: Ctx): Reply {
  const m = mine(c)
  const byCo = new Map<string, number>(), byCity = new Map<string, number>()
  for (const r of m) {
    byCo.set(r.job.company, (byCo.get(r.job.company) || 0) + 1)
    for (const k of Object.keys(CITIES)) if (k !== 'any' && k !== 'remote' && inCity(r.job, k)) byCity.set(CITY_LABELS[k], (byCity.get(CITY_LABELS[k]) || 0) + 1)
    if (r.job.remote) byCity.set('Remote', (byCity.get('Remote') || 0) + 1)
  }
  const companies = [...byCo.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
  const cities = [...byCity.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
  return {
    text: `Right now **${m.length}** open roles match ${c.profile.targetRole || 'your field'}. Here's who's hiring the most, and where.`,
    card: { type: 'market', companies, cities },
    follow: companies[0] ? [`Show roles at ${companies[0][0]}`, cities[0] ? `Roles in ${cities[0][0]}` : 'Remote roles'] : [],
    steps: ['Grouping open roles by company', 'Grouping them by city'],
  }
}

function prep(r: Ranked): Reply {
  const j = r.job
  const qs = [
    `Walk us through a project where you used ${r.fit.matched[0] || 'your core skills'}. What was the problem and what changed because of your work?`,
    `Why ${j.company}, and why this ${j.title} role now?`,
    r.fit.matched[1] ? `How do you approach ${r.fit.matched[1]} when timelines are tight?` : 'How do you prioritise when everything is urgent?',
    r.fit.missing[0] ? `The team uses ${r.fit.missing[0]}. How quickly could you get productive with it?` : 'What would you want to learn in your first 90 days?',
    `Tell us about a time you disagreed with ${/design/i.test(j.title) ? 'a product manager or engineer' : 'a teammate'}. How did it end?`,
    `${j.seniority === 'Senior' || j.seniority === 'Lead' ? 'How have you raised the bar for the people around you?' : 'What feedback changed how you work?'}`,
  ]
  return {
    text: `Here's what **${j.company}** will likely ask for **${j.title}**, based on the job post and your resume. Have one real story ready for each.`,
    card: { type: 'prep', jobId: j.id, questions: qs },
    patch: { focus: j.id },
    follow: ['Who should I contact there?', 'Apply to this one'],
    steps: ['Reading the job post', 'Finding where your resume matches and where it doesn\'t', 'Writing likely questions'],
  }
}

function help(c: Ctx): Reply {
  return {
    text: `I can find roles, apply with you step by step, and keep your search moving. Try one of these, ${first(c.profile)}:`,
    follow: STARTERS.slice(0, 5),
  }
}

/** Works out what the message asks for and answers it. */
export function respond(text: string, c: Ctx): Reply {
  const t = text.toLowerCase().trim()
  const inFlow = continueApply(text, c)
  if (inFlow) return inFlow

  if (/^(hi|hello|hey|good (morning|afternoon|evening)|yo)\b/.test(t) || /\b(brief|what'?s new|anything new|updates?|today for me|morning)\b/.test(t)) return brief(c)

  if (/\b(shortlist|short-list|short list|auto[- ]?apply|prepare (my )?applications?)\b/.test(t)) return shortlist(c)

  if (/\b(apply|applying)\b/.test(t)) {
    const r = jobFrom(text, c)
    if (r) return startApply(r, c)
    return { text: 'Which role should I apply to? Ask me to find some first, like "senior design roles in Bengaluru".', follow: ["What's new for me today?"] }
  }
  if (/\bcover letter\b/.test(t)) {
    const r = jobFrom(text, c)
    if (r) return { text: `Here's a cover letter for **${r.job.title}** at **${r.job.company}**, written from your resume. Copy it, or open the application and edit it there.`, card: { type: 'letter', jobId: r.job.id }, patch: { focus: r.job.id }, follow: ['Apply to this one'], steps: ['Reading the job post', 'Picking your most relevant experience', 'Writing the letter'] }
  }
  if (/\b(follow ?up|chase|nudge|status|my applications|tracker)\b/.test(t)) {
    const due = followups(c)
    const applied = Object.values(c.tracked).filter((x) => x.stage !== 'Saved')
    if (!due.length) return { text: applied.length ? `You have ${plural(applied.length, 'application')} in progress and none is due a follow-up yet. I nudge you 7 days after applying, and after interviews.` : "You haven't applied anywhere yet. Want me to find your best matches?", follow: applied.length ? ["What's new for me today?"] : ["What's new for me today?", 'Apply to the first one'] }
    return { text: `These are due. I've drafted a short follow-up for each; tap to copy it.`, card: { type: 'followups', ids: due.map((x) => x.job.id) }, follow: ["What's new for me today?"], steps: ['Checking your applications', 'Finding the ones waiting 7+ days', 'Drafting follow-ups'] }
  }
  if (/\b(skill|skills|learn|gap|gaps|improve|upskill)\b/.test(t) && !/\b(roles|jobs) (that )?(need|ask)/.test(t)) {
    const how = t.match(/how (do|can|should) i learn (.+?)\??$/)
    if (how) return { text: `A quick path for **${how[2]}**:\n\n- Spend a weekend on the official docs or a free course\n- Rebuild one screen or feature from your past work with it\n- Add that piece to your portfolio and resume\n\nThen tell me and I'll add it to your profile so your scores update.`, follow: ['Which skills should I learn next?'] }
    return gaps(c)
  }
  if (/\b(interview|prep|prepare|questions)\b/.test(t)) {
    const r = jobFrom(text, c)
    if (r) return prep(r)
  }
  if (/\b(contact|refer|referral|recruiter|hiring manager|reach out|connect|network)\b/.test(t)) {
    const r = jobFrom(text, c)
    if (r) return { text: `For **${r.job.title}** at **${r.job.company}**, these are the people worth reaching. Each has a note drafted from your resume.`, card: { type: 'contacts', jobId: r.job.id }, patch: { focus: r.job.id }, follow: ['Apply to this one', 'Prep me for this interview'], steps: ['Working out who hires for this team', 'Writing a note for each person'] }
  }
  if (/\b(who'?s hiring|who is hiring|hiring the most|companies|market|trend|where)\b/.test(t)) return market(c)

  const q = parseQuery(text, c)
  const searching = q.years || q.words.length || q.city || q.remote || q.days || q.level || q.minFit || q.company || /\b(jobs?|roles?|openings?|positions?)\b/.test(t)
  if (!searching) return help(c)
  const hits = search(q, c)
  const top = hits.slice(0, 5)
  const what = describe(q)
  if (!hits.length) {
    return {
      text: `I couldn't find ${what} right now. I'll keep checking, and you can widen the search.`,
      follow: [q.city ? 'Remote design roles posted this week' : 'Roles in Bengaluru', 'Show all roles in my field', "Who's hiring people like me?"],
      steps: ['Searching every open role', 'Filtering by what you asked'],
    }
  }
  return {
    text: `I found **${hits.length}** ${what}. Here are the best fits${hits.length > 5 ? ' (top 5)' : ''}. Ask me to apply to any of them.`,
    card: { type: 'jobs', ids: top.map((r) => r.job.id), total: hits.length, q: [q.words.join(' '), q.company || ''].join(' ').trim() || undefined },
    patch: { lastJobs: top.map((r) => r.job.id), focus: top[0].job.id },
    follow: ['Apply to the first one', 'Prep me for the first one', top[0] ? `Who should I contact at ${top[0].job.company}?` : ''].filter(Boolean),
    steps: [`Searching ${c.ranked.length.toLocaleString('en-IN')} open roles`, `Filtering: ${what}`, 'Ranking them by fit to your resume'],
  }
}
