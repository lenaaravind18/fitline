// Live jobs from free, public, key-less job-board APIs (all send CORS headers, so the browser
// calls them directly: no server, no cost). Greenhouse, Lever and Ashby are the applicant-tracking
// systems companies use for their careers pages; SmartRecruiters hosts many Indian employers
// (Swiggy, Bosch, Freshworks); Remotive and Arbeitnow are open job boards; Adzuna is an Indian
// job aggregator, searched on the server when its key is set.

import { payRange, trustIssue, wantsImmediate } from './screen'
import { extractSkills, roleFamilies, seniorityOf, SOFT, type Seniority } from './skills'

export type Source = 'greenhouse' | 'lever' | 'ashby' | 'smartrecruiters' | 'remotive' | 'arbeitnow' | 'workday' | 'ibm' | 'adzuna'

export interface Job {
  id: string
  source: Source
  title: string
  company: string
  domain?: string
  location: string
  remote: boolean
  /** Remote and open to people in India (not limited to another country). */
  remoteIndia: boolean
  india: boolean
  type?: string
  department?: string
  url: string
  postedAt?: string
  firstSeen: string
  skills: string[]
  expMin?: number
  expMax?: number
  seniority: Seniority
  families: string[]
  /** Why the posting can't be trusted (no named employer, a fee, gig pay), read from its full text. */
  trust?: string
  /** Pay range the posting states, in lakhs a year. */
  pay?: [number, number]
  /** Asks for immediate joiners. */
  immediate?: boolean
  /** Plain-text excerpt kept in the cache; the full description is loaded on demand. */
  excerpt: string
  /** Full HTML description, only in memory. */
  html?: string
  board: string
}

interface Board { source: Source; slug: string; company: string; domain: string; host?: string; tenant?: string; site?: string }

// Big employers (Workday and IBM) don't allow direct browser calls, so /api/bigco fetches them on the server.
const DEPLOYED = 'https://fitline-nu.vercel.app'
const API = location.protocol.startsWith('http') && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? '' : DEPLOYED
const wd = (slug: string, company: string, domain: string, host: string, tenant: string, site: string): Board => ({ source: 'workday', slug, company, domain, host, tenant, site })

// Company careers boards. Add any company that hosts its jobs on Greenhouse, Lever or Ashby:
// the slug is the part after boards.greenhouse.io/, jobs.lever.co/ or jobs.ashbyhq.com/.
export const BOARDS: Board[] = [
  { source: 'lever', slug: 'paytm', company: 'Paytm', domain: 'paytm.com' },
  { source: 'lever', slug: 'meesho', company: 'Meesho', domain: 'meesho.com' },
  { source: 'lever', slug: 'zeta', company: 'Zeta', domain: 'zeta.tech' },
  { source: 'lever', slug: 'cred', company: 'CRED', domain: 'cred.club' },
  { source: 'greenhouse', slug: 'groww', company: 'Groww', domain: 'groww.in' },
  { source: 'greenhouse', slug: 'zscaler', company: 'Zscaler', domain: 'zscaler.com' },
  { source: 'greenhouse', slug: 'okta', company: 'Okta', domain: 'okta.com' },
  { source: 'greenhouse', slug: 'mongodb', company: 'MongoDB', domain: 'mongodb.com' },
  { source: 'greenhouse', slug: 'databricks', company: 'Databricks', domain: 'databricks.com' },
  { source: 'greenhouse', slug: 'rubrik', company: 'Rubrik', domain: 'rubrik.com' },
  { source: 'greenhouse', slug: 'gitlab', company: 'GitLab', domain: 'gitlab.com' },
  { source: 'greenhouse', slug: 'elastic', company: 'Elastic', domain: 'elastic.co' },
  { source: 'greenhouse', slug: 'twilio', company: 'Twilio', domain: 'twilio.com' },
  { source: 'greenhouse', slug: 'airbnb', company: 'Airbnb', domain: 'airbnb.com' },
  { source: 'greenhouse', slug: 'coinbase', company: 'Coinbase', domain: 'coinbase.com' },
  { source: 'greenhouse', slug: 'druva', company: 'Druva', domain: 'druva.com' },
  { source: 'greenhouse', slug: 'figma', company: 'Figma', domain: 'figma.com' },
  { source: 'greenhouse', slug: 'cloudflare', company: 'Cloudflare', domain: 'cloudflare.com' },
  { source: 'ashby', slug: 'openai', company: 'OpenAI', domain: 'openai.com' },
  { source: 'ashby', slug: 'notion', company: 'Notion', domain: 'notion.so' },
  { source: 'ashby', slug: 'ramp', company: 'Ramp', domain: 'ramp.com' },
  { source: 'ashby', slug: 'cohere', company: 'Cohere', domain: 'cohere.com' },
  { source: 'ashby', slug: 'supabase', company: 'Supabase', domain: 'supabase.com' },
  { source: 'ashby', slug: 'linear', company: 'Linear', domain: 'linear.app' },
  { source: 'lever', slug: 'spotify', company: 'Spotify', domain: 'spotify.com' },
  { source: 'lever', slug: 'palantir', company: 'Palantir', domain: 'palantir.com' },
  { source: 'lever', slug: 'mindtickle', company: 'Mindtickle', domain: 'mindtickle.com' },
  { source: 'greenhouse', slug: 'inmobi', company: 'InMobi', domain: 'inmobi.com' },
  { source: 'greenhouse', slug: 'hackerrank', company: 'HackerRank', domain: 'hackerrank.com' },
  { source: 'greenhouse', slug: 'highradius', company: 'HighRadius', domain: 'highradius.com' },
  { source: 'greenhouse', slug: 'stripe', company: 'Stripe', domain: 'stripe.com' },
  { source: 'greenhouse', slug: 'samsara', company: 'Samsara', domain: 'samsara.com' },
  { source: 'greenhouse', slug: 'datadog', company: 'Datadog', domain: 'datadoghq.com' },
  { source: 'ashby', slug: 'sarvam', company: 'Sarvam AI', domain: 'sarvam.ai' },
  { source: 'ashby', slug: 'atlan', company: 'Atlan', domain: 'atlan.com' },
  { source: 'ashby', slug: 'composio', company: 'Composio', domain: 'composio.dev' },
  { source: 'ashby', slug: 'elevenlabs', company: 'ElevenLabs', domain: 'elevenlabs.io' },
  wd('accenture', 'Accenture', 'accenture.com', 'accenture.wd103.myworkdayjobs.com', 'accenture', 'AccentureCareers'),
  wd('pwc', 'PwC', 'pwc.com', 'pwc.wd3.myworkdayjobs.com', 'pwc', 'Global_Experienced_Careers'),
  wd('salesforce', 'Salesforce', 'salesforce.com', 'salesforce.wd12.myworkdayjobs.com', 'salesforce', 'External_Career_Site'),
  wd('intel', 'Intel', 'intel.com', 'intel.wd1.myworkdayjobs.com', 'intel', 'External'),
  wd('paypal', 'PayPal', 'paypal.com', 'paypal.wd1.myworkdayjobs.com', 'paypal', 'jobs'),
  wd('philips', 'Philips', 'philips.com', 'philips.wd3.myworkdayjobs.com', 'philips', 'jobs-and-careers'),
  wd('adobe', 'Adobe', 'adobe.com', 'adobe.wd5.myworkdayjobs.com', 'adobe', 'external_experienced'),
  wd('nvidia', 'NVIDIA', 'nvidia.com', 'nvidia.wd5.myworkdayjobs.com', 'nvidia', 'NVIDIAExternalCareerSite'),
  wd('mastercard', 'Mastercard', 'mastercard.com', 'mastercard.wd1.myworkdayjobs.com', 'mastercard', 'CorporateCareers'),
  wd('target', 'Target', 'target.com', 'target.wd5.myworkdayjobs.com', 'target', 'targetcareers'),
  wd('wellsfargo', 'Wells Fargo', 'wellsfargo.com', 'wf.wd1.myworkdayjobs.com', 'wf', 'WellsFargoJobs'),
  wd('barclays', 'Barclays', 'barclays.com', 'barclays.wd3.myworkdayjobs.com', 'barclays', 'External_Career_Site_Barclays'),
  wd('morganstanley', 'Morgan Stanley', 'morganstanley.com', 'ms.wd5.myworkdayjobs.com', 'ms', 'External'),
  wd('citi', 'Citi', 'citi.com', 'citi.wd5.myworkdayjobs.com', 'citi', '2'),
  wd('statestreet', 'State Street', 'statestreet.com', 'statestreet.wd1.myworkdayjobs.com', 'statestreet', 'Global'),
  wd('workday', 'Workday', 'workday.com', 'workday.wd5.myworkdayjobs.com', 'workday', 'Workday'),
  wd('hp', 'HP', 'hp.com', 'hp.wd5.myworkdayjobs.com', 'hp', 'ExternalCareerSite'),
  wd('thomsonreuters', 'Thomson Reuters', 'thomsonreuters.com', 'thomsonreuters.wd5.myworkdayjobs.com', 'thomsonreuters', 'External_Career_Site'),
  wd('autodesk', 'Autodesk', 'autodesk.com', 'autodesk.wd1.myworkdayjobs.com', 'autodesk', 'Ext'),
  wd('cisco', 'Cisco', 'cisco.com', 'cisco.wd5.myworkdayjobs.com', 'cisco', 'Cisco_Careers'),
  wd('micron', 'Micron', 'micron.com', 'micron.wd1.myworkdayjobs.com', 'micron', 'External'),
  wd('analogdevices', 'Analog Devices', 'analog.com', 'analogdevices.wd1.myworkdayjobs.com', 'analogdevices', 'External'),
  wd('novartis', 'Novartis', 'novartis.com', 'novartis.wd3.myworkdayjobs.com', 'novartis', 'Novartis_Careers'),
  wd('gsk', 'GSK', 'gsk.com', 'gsk.wd5.myworkdayjobs.com', 'gsk', 'GSKCareers'),
  wd('pfizer', 'Pfizer', 'pfizer.com', 'pfizer.wd1.myworkdayjobs.com', 'pfizer', 'PfizerCareers'),
  { source: 'ibm', slug: 'ibm', company: 'IBM', domain: 'ibm.com' },
  // SmartRecruiters: the slug is the part after jobs.smartrecruiters.com/. Only India roles are asked for.
  { source: 'smartrecruiters', slug: 'Swiggy', company: 'Swiggy', domain: 'swiggy.com' },
  { source: 'smartrecruiters', slug: 'BoschGroup', company: 'Bosch', domain: 'bosch.com' },
  { source: 'smartrecruiters', slug: 'Freshworks', company: 'Freshworks', domain: 'freshworks.com' },
  { source: 'smartrecruiters', slug: 'NielsenIQ', company: 'NielsenIQ', domain: 'nielseniq.com' },
  { source: 'smartrecruiters', slug: 'Experian', company: 'Experian', domain: 'experian.com' },
  { source: 'smartrecruiters', slug: 'Wise', company: 'Wise', domain: 'wise.com' },
  { source: 'smartrecruiters', slug: 'Continental', company: 'Continental', domain: 'continental.com' },
  { source: 'smartrecruiters', slug: 'Grab', company: 'Grab', domain: 'grab.com' },
  { source: 'smartrecruiters', slug: 'WesternDigital', company: 'Western Digital', domain: 'westerndigital.com' },
  { source: 'smartrecruiters', slug: 'Unacademy', company: 'Unacademy', domain: 'unacademy.com' },
  { source: 'smartrecruiters', slug: 'Cars24', company: 'Cars24', domain: 'cars24.com' },
  { source: 'smartrecruiters', slug: 'Upstox', company: 'Upstox', domain: 'upstox.com' },
  { source: 'smartrecruiters', slug: 'Whatfix', company: 'Whatfix', domain: 'whatfix.com' },
  // More India-heavy careers boards.
  { source: 'greenhouse', slug: 'razorpaysoftwareprivatelimited', company: 'Razorpay', domain: 'razorpay.com' },
  { source: 'greenhouse', slug: 'agoda', company: 'Agoda', domain: 'agoda.com' },
  { source: 'greenhouse', slug: 'toast', company: 'Toast', domain: 'toasttab.com' },
  { source: 'greenhouse', slug: 'observeai', company: 'Observe.AI', domain: 'observe.ai' },
  { source: 'greenhouse', slug: 'turing', company: 'Turing', domain: 'turing.com' },
  { source: 'greenhouse', slug: 'coursera', company: 'Coursera', domain: 'coursera.org' },
  { source: 'ashby', slug: 'tekion', company: 'Tekion', domain: 'tekion.com' },
  { source: 'ashby', slug: 'bureau', company: 'Bureau', domain: 'bureau.id' },
  { source: 'lever', slug: 'fampay', company: 'FamPay', domain: 'famapp.in' },
  { source: 'adzuna', slug: 'adzuna', company: 'Adzuna', domain: 'adzuna.in' },
  { source: 'remotive', slug: 'remotive', company: 'Remotive', domain: 'remotive.com' },
  { source: 'arbeitnow', slug: 'arbeitnow', company: 'Arbeitnow', domain: 'arbeitnow.com' },
]

const INDIA = /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|gurgaon|gurugram|chennai|noida|delhi|new delhi|ncr|kolkata|ahmedabad|kochi|coimbatore|jaipur|chandigarh|trivandrum|thiruvananthapuram|indore|mysore|mysuru)\b/i
const REMOTE = /\bremote|anywhere|work from home|wfh|distributed\b/i

const GLOBAL = /\b(anywhere|worldwide|global|globally|apac|asia|asia pacific|international|any location)\b/i

/** Remote roles often say "Remote (US)" or "Remote, Canada": only count them as open to India when they don't. */
function remoteOpenToIndia(location: string) {
  if (INDIA.test(location) || GLOBAL.test(location)) return true
  const rest = location
    .replace(/\b(fully remote|remote|work from home|wfh|distributed|hybrid|first|ok|friendly)\b/gi, '')
    .replace(/[()·,;|/\s–-]+/g, '')
  return rest.length === 0
}

export function decodeHtml(s: string) {
  const t = document.createElement('textarea')
  t.innerHTML = s
  return t.value
}

export function htmlToText(html: string) {
  const d = new DOMParser().parseFromString(html, 'text/html')
  d.querySelectorAll('script,style').forEach((n) => n.remove())
  return (d.body.textContent || '').replace(/\s+/g, ' ').trim()
}

/** Pulls "3+ years", "2-5 years", "minimum of 4 years" out of a job post. */
export function extractExperience(text: string): { min?: number; max?: number } {
  const t = text.toLowerCase()
  const range = t.match(/(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*\+?\s*(?:years|yrs)/)
  if (range) {
    const a = +range[1], b = +range[2]
    if (a <= 20 && b <= 25 && a <= b) return { min: a, max: b }
  }
  const mins: number[] = []
  for (const m of t.matchAll(/(?:minimum(?: of)?|at least|over|more than)?\s*(\d{1,2})\s*\+?\s*(?:\+\s*)?(?:years|yrs)(?:'|’)?\s*(?:of)?\s*(?:\w+\s){0,4}?(?:experience|exp\b|industry|professional|work)/g)) {
    const n = +m[1]
    if (n > 0 && n <= 20) mins.push(n)
  }
  if (mins.length) return { min: Math.min(...mins) }
  if (/\b(fresher|freshers|new grad|graduate program|no experience required|entry[- ]level)\b/.test(t)) return { min: 0, max: 1 }
  return {}
}

/** Older builds wrote a garbled separator ("Â·"), and some boards repeat a city: tidy both. */
export function cleanLocation(l: string) {
  const parts = (l || "").split(/\s*(?:Â)?·\s*/).filter(Boolean)
  return [...new Map(parts.map((p) => [p.toLowerCase(), p])).values()].join(" · ")
}

function finish(partial: Omit<Job, 'skills' | 'expMin' | 'expMax' | 'seniority' | 'families' | 'excerpt' | 'india' | 'remote' | 'remoteIndia' | 'firstSeen' | 'trust' | 'pay' | 'immediate'> & { text: string; remoteHint?: boolean }, seen: Record<string, string>, firstRun = false): Job {
  const { text, remoteHint, ...j } = partial
  j.location = cleanLocation(j.location)
  const full = `${j.title}. ${text}`
  const exp = extractExperience(text)
  const seniority = seniorityOf(j.title)
  // On the very first load everything is "new" to us, so fall back to the posting date.
  const firstSeen = seen[j.id] || (firstRun && j.postedAt ? j.postedAt : new Date().toISOString())
  seen[j.id] = firstSeen
  const location = j.location || (remoteHint ? 'Remote' : 'Location not listed')
  const remote = !!remoteHint || REMOTE.test(j.location)
  return {
    ...j,
    location,
    remote,
    remoteIndia: remote && remoteOpenToIndia(location),
    india: INDIA.test(j.location),
    skills: [...extractSkills(full)].filter((x) => !SOFT.has(x)),
    expMin: exp.min ?? (seniority === 'Intern' ? 0 : undefined),
    expMax: exp.max,
    seniority,
    families: roleFamilies(j.title),
    excerpt: text.slice(0, 420),
    firstSeen,
    trust: trustIssue(j.company, j.title, text),
    pay: payRange(text),
    immediate: wantsImmediate(text) || undefined,
  }
}

/** Runs fn over items, n at a time; a failed item becomes undefined. */
async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<(R | undefined)[]> {
  const out: (R | undefined)[] = []
  let i = 0
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch(() => undefined) }
  }))
  return out
}

async function getJson(url: string, signal?: AbortSignal) {
  const r = await fetch(url, { signal })
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r.json()
}

/* eslint-disable @typescript-eslint/no-explicit-any */
async function loadBoard(b: Board, seen: Record<string, string>, fr: boolean, signal?: AbortSignal, query = ''): Promise<Job[]> {
  if (b.source === 'workday' || b.source === 'ibm' || b.source === 'adzuna') {
    // These are searched, not listed in full: without a target role there's nothing to ask for.
    if (!query) return []
    const qs = new URLSearchParams({ kind: b.source, q: query, ...(b.host ? { host: b.host, tenant: b.tenant!, site: b.site! } : {}) })
    const d = await getJson(`${API}/api/bigco?${qs}`, signal)
    const prefix = { ibm: 'ib', adzuna: 'az', workday: 'wd' }[b.source]
    return (d.jobs as any[]).map((x) => ({
      ...finish({ id: `${prefix}-${b.slug}-${x.id}`, source: b.source, title: x.title, company: x.company || b.company, domain: x.company ? undefined : b.domain, location: x.location || '', url: x.url, postedAt: x.postedAt, type: x.type, department: x.department, text: htmlToText(x.html || ''), board: b.slug }, seen, fr),
      html: x.html,
    }))
  }
  if (b.source === 'smartrecruiters') {
    // The list has no description, so read the details of the first 40 (most recent) India roles.
    const base = `https://api.smartrecruiters.com/v1/companies/${b.slug}/postings`
    const qs = new URLSearchParams({ country: 'in', limit: '100', ...(query ? { q: query } : {}) })
    const d = await getJson(`${base}?${qs}`, signal)
    const list = (d.content as any[]).slice(0, 40)
    const details = await pool(list, 6, (x) => getJson(`${base}/${x.id}`, signal))
    return list.map((x, i) => {
      const det = details[i]
      const s = det?.jobAd?.sections || {}
      const html = ['jobDescription', 'qualifications', 'additionalInformation'].map((k) => s[k]?.text ? `${s[k].title ? `<h3>${s[k].title}</h3> ` : ''}${s[k].text}` : '').join('')
      const loc = x.location || {}
      return {
        ...finish({ id: `sr-${b.slug}-${x.id}`, source: 'smartrecruiters', title: x.name, company: b.company, domain: b.domain, location: loc.fullLocation || [loc.city, 'India'].filter(Boolean).join(', '), url: det?.postingUrl || `https://jobs.smartrecruiters.com/${b.slug}/${x.id}`, postedAt: x.releasedDate, type: x.typeOfEmployment?.label, department: x.department?.label || x.function?.label, text: htmlToText(html) || `${x.function?.label || ''} ${x.experienceLevel?.label || ''}`, remoteHint: loc.remote, board: b.slug }, seen, fr),
        html,
      }
    })
  }
  if (b.source === 'greenhouse') {
    const d = await getJson(`https://boards-api.greenhouse.io/v1/boards/${b.slug}/jobs?content=true`, signal)
    return (d.jobs as any[]).map((x) => {
      const html = decodeHtml(x.content || '')
      return {
        ...finish({ id: `gh-${b.slug}-${x.id}`, source: 'greenhouse', title: x.title, company: b.company, domain: b.domain, location: x.location?.name || '', url: x.absolute_url, postedAt: x.first_published || x.updated_at, department: x.departments?.[0]?.name, text: htmlToText(html), board: b.slug }, seen, fr),
        html,
      }
    })
  }
  if (b.source === 'lever') {
    const d = (await getJson(`https://api.lever.co/v0/postings/${b.slug}?mode=json`, signal)) as any[]
    return d.map((x) => {
      const lists = (x.lists || []).map((l: any) => `<h3>${l.text}</h3><ul>${l.content}</ul>`).join('')
      const html = `${x.description || ''}${lists}${x.additional || ''}`
      const loc = [x.categories?.location, ...(x.categories?.allLocations || [])].filter(Boolean)
      return {
        ...finish({ id: `lv-${b.slug}-${x.id}`, source: 'lever', title: x.text, company: b.company, domain: b.domain, location: [...new Map(loc.map((l: string) => [l.toLowerCase(), l])).values()].join(' · '), url: x.hostedUrl, postedAt: x.createdAt ? new Date(x.createdAt).toISOString() : undefined, type: x.categories?.commitment, department: x.categories?.team || x.categories?.department, text: `${x.descriptionPlain || ''} ${(x.lists || []).map((l: any) => l.text + ' ' + htmlToText(l.content || '')).join(' ')} ${x.additionalPlain || ''}`, remoteHint: x.workplaceType === 'remote', board: b.slug }, seen, fr),
        html,
      }
    })
  }
  if (b.source === 'ashby') {
    const d = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${b.slug}`, signal)
    return (d.jobs as any[]).filter((x) => x.isListed !== false).map((x) => {
      const locs = [x.location, ...(x.secondaryLocations || []).map((s: any) => s.location)].filter(Boolean)
      return {
        ...finish({ id: `ab-${b.slug}-${x.id}`, source: 'ashby', title: x.title, company: b.company, domain: b.domain, location: [...new Set(locs)].join(' · '), url: x.jobUrl, postedAt: x.publishedAt, type: x.employmentType?.replace(/([a-z])([A-Z])/g, '$1-$2'), department: x.department, text: x.descriptionPlain || '', remoteHint: x.isRemote, board: b.slug }, seen, fr),
        html: x.descriptionHtml,
      }
    })
  }
  if (b.source === 'remotive') {
    const d = await getJson('https://remotive.com/api/remote-jobs?limit=600', signal)
    return (d.jobs as any[]).map((x) => ({
      ...finish({ id: `rm-${x.id}`, source: 'remotive', title: x.title, company: x.company_name, domain: guessDomain(x.url_company || ''), location: x.candidate_required_location ? `Remote · ${x.candidate_required_location}` : 'Remote', url: x.url, postedAt: x.publication_date, type: x.job_type?.replace('_', '-'), department: x.category, text: `${(x.tags || []).join(', ')}. ${htmlToText(x.description || '')}`, remoteHint: true, board: 'remotive' }, seen, fr),
      html: x.description,
    }))
  }
  const d = await getJson('https://www.arbeitnow.com/api/job-board-api', signal)
  return (d.data as any[]).map((x) => ({
    ...finish({ id: `an-${x.slug}`, source: 'arbeitnow', title: x.title, company: x.company_name, location: x.remote ? `Remote${x.location ? ' · ' + x.location : ''}` : x.location, url: x.url, postedAt: x.created_at ? new Date(x.created_at * 1000).toISOString() : undefined, type: (x.job_types || [])[0], text: `${(x.tags || []).join(', ')}. ${htmlToText(x.description || '')}`, remoteHint: x.remote, board: 'arbeitnow' }, seen, fr),
    html: x.description,
  }))
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function guessDomain(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return undefined }
}

// ---- Cache: the compact job list (no HTML) lives in IndexedDB for a few hours. ----
// IndexedDB, not localStorage: thousands of jobs are several MB, past localStorage's ~5 MB cap.
const DB = 'fitline'
const STORE = 'kv'
export const TTL = 6 * 60 * 60 * 1000

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
async function kvGet<T>(key: string): Promise<T | undefined> {
  try {
    const db = await idb()
    return await new Promise((resolve, reject) => {
      const r = db.transaction(STORE).objectStore(STORE).get(key)
      r.onsuccess = () => resolve(r.result as T)
      r.onerror = () => reject(r.error)
    })
  } catch { return undefined }
}
async function kvSet(key: string, value: unknown) {
  try {
    const db = await idb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(value, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch { /* private mode or blocked storage: the app still works, just without a cache */ }
}

export interface FeedStatus { board: Board; state: 'loading' | 'ok' | 'error'; count: number }
export interface JobCache { at: number; jobs: Job[]; query?: string }

export async function readCache(): Promise<JobCache | null> {
  const c = await kvGet<JobCache>('jobs.v2')
  if (!c || !Array.isArray(c.jobs)) return null
  // Role rules change between versions; re-derive each job's track so saved jobs follow the current rules.
  lastQuery = c.query || ''
  return { ...c, jobs: c.jobs.map((j) => ({ ...j, location: cleanLocation(j.location), families: roleFamilies(j.title) })) }
}

export function cacheFresh(c: { at: number } | null) {
  return !!c && Date.now() - c.at < TTL
}

/** Loads every board in parallel, reporting progress, and returns the merged list. */
/** The words to search big employers with: the target role without seniority ("Senior Product Designer" -> "Product Designer"). */
export function roleQuery(role?: string) {
  return (role || '').replace(/\(.*?\)/g, ' ').replace(/\b(senior|sr\.?|junior|jr\.?|lead|principal|staff|associate|head of|intern|trainee|i{1,3}|[1-3])\b/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 50)
}

export async function loadAllJobs(onProgress: (s: FeedStatus[], jobs: Job[]) => void, signal?: AbortSignal, query = ''): Promise<Job[]> {
  lastQuery = query
  const seen = (await kvGet<Record<string, string>>('seen')) || {}
  const firstRun = Object.keys(seen).length === 0
  const status: FeedStatus[] = BOARDS.map((board) => ({ board, state: 'loading', count: 0 }))
  let all: Job[] = []
  onProgress([...status], all)
  await Promise.all(
    BOARDS.map(async (b, i) => {
      try {
        const jobs = await loadBoard(b, seen, firstRun, signal, query)
        status[i] = { board: b, state: 'ok', count: jobs.length }
        all = all.concat(jobs)
      } catch {
        status[i] = { board: b, state: signal?.aborted ? 'loading' : 'error', count: 0 }
      }
      if (!signal?.aborted) onProgress([...status], all)
    }),
  )
  if (signal?.aborted) return all
  // Keep "first seen" only for jobs that are still live, so the map doesn't grow forever.
  const kept: Record<string, string> = {}
  for (const j of all) kept[j.id] = seen[j.id]
  await kvSet('seen', kept)
  await kvSet('jobs.v2', { at: Date.now(), query, jobs: all.map(({ html: _html, ...j }) => j) })
  return all
}

/** The full description for a job loaded from the cache (no HTML kept there). */
export async function loadDescription(job: Job): Promise<string> {
  const [, ...rest] = job.id.split('-')
  if (job.source === 'greenhouse') {
    const id = rest[rest.length - 1]
    const d = await getJson(`https://boards-api.greenhouse.io/v1/boards/${job.board}/jobs/${id}`)
    return decodeHtml(d.content || '')
  }
  if (job.source === 'lever') {
    const id = job.id.slice(`lv-${job.board}-`.length)
    const x = await getJson(`https://api.lever.co/v0/postings/${job.board}/${id}?mode=json`)
    const lists = (x.lists || []).map((l: { text: string; content: string }) => `<h3>${l.text}</h3><ul>${l.content}</ul>`).join('')
    return `${x.description || ''}${lists}${x.additional || ''}`
  }
  if (job.source === 'smartrecruiters') {
    const id = job.id.slice(`sr-${job.board}-`.length)
    const d = await getJson(`https://api.smartrecruiters.com/v1/companies/${job.board}/postings/${id}`)
    const s = d.jobAd?.sections || {}
    return ['jobDescription', 'qualifications', 'additionalInformation'].map((k) => s[k]?.text ? `${s[k].title ? `<h3>${s[k].title}</h3> ` : ''}${s[k].text}` : '').join('')
  }
  if (job.source === 'workday' || job.source === 'ibm' || job.source === 'adzuna') {
    // The server already fetched these with full text; ask again (served from the edge cache).
    const b = BOARDS.find((x) => x.slug === job.board)
    if (b) {
      const all = await loadBoard(b, {}, false, undefined, lastQuery)
      const hit = all.find((j) => j.id === job.id)
      if (hit?.html) return hit.html
    }
  }
  return `<p>${job.excerpt}…</p>`
}
let lastQuery = ''

export function logoUrl(domain?: string) {
  return domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=128` : undefined
}
