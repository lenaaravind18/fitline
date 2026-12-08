// GET /api/people?company=Okta&role=recruiter&city=Chennai
// With a city, people there come first, then the rest of that state, then the rest of India.
// Finds public LinkedIn profiles through Serper (Google results), so the app can list real people to contact.
// The key lives in the Vercel env var SERPER_API_KEY and never reaches the browser.
// The query is built here from two short fields, so the key can't be used for other searches.

const ALLOWED = [/^https:\/\/fitline-nu\.vercel\.app$/, /^https:\/\/fitline-[\w-]+-lena-aravinds-projects\.vercel\.app$/, /^https:\/\/localhost$/, /^https?:\/\/localhost(:\d+)?$/, /^capacitor:\/\/localhost$/]

const clean = (s) => String(s || '').replace(/["\n\r]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)

/** "Priya Sharma - Senior Recruiter - Okta | LinkedIn" → { name, headline } */
function parseTitle(title) {
  const t = String(title || '').replace(/\s*[|\-–]\s*LinkedIn.*$/i, '').trim()
  const parts = t.split(/\s+[-–|]\s+/).map((p) => p.trim()).filter(Boolean)
  const name = (parts.shift() || '').replace(/\s*\(.*?\)\s*/g, ' ').trim()
  return { name, headline: parts.join(' · ') }
}

/**
 * Profile photos: one Google Images lookup per person, all in one batched Serper call.
 * Only LinkedIn profile pictures (media.licdn.com .../profile-displayphoto...) are used, never logos or random images.
 */
async function findPhotos(key, people, company) {
  try {
    const r = await fetch('https://google.serper.dev/images', {
      method: 'POST',
      headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
      body: JSON.stringify(people.map((p) => ({ q: `"${p.name}" ${company} linkedin`, num: 10 }))),
    })
    if (!r.ok) return []
    const data = await r.json()
    const list = Array.isArray(data) ? data : [data]
    return list.map((d, i) => {
      const first = people[i].name.split(' ')[0].toLowerCase()
      const hit = (d?.images || []).find((im) => /^https:\/\/media\.licdn\.com\/dms\/image\/.*profile-displayphoto/i.test(im.imageUrl || '') && String(im.title || '').toLowerCase().includes(first))
      return hit ? String(hit.imageUrl).slice(0, 800) : undefined
    })
  } catch {
    return []
  }
}

// Indian cities the app knows: the state around each, and the name Google's location setting expects.
const REGIONS = [
  { re: /^(chennai|madras)$/i, city: 'Chennai', state: 'Tamil Nadu', near: ['Chennai', 'Tamil Nadu', 'Coimbatore', 'Madurai'] },
  { re: /^(coimbatore)$/i, city: 'Coimbatore', state: 'Tamil Nadu', near: ['Coimbatore', 'Tamil Nadu', 'Chennai'] },
  { re: /^(bengaluru|bangalore)$/i, city: 'Bengaluru', state: 'Karnataka', near: ['Bengaluru', 'Bangalore', 'Karnataka', 'Mysuru'] },
  { re: /^(hyderabad|secunderabad)$/i, city: 'Hyderabad', state: 'Telangana', near: ['Hyderabad', 'Telangana', 'Secunderabad'] },
  { re: /^(mumbai|bombay|navi mumbai|thane)$/i, city: 'Mumbai', state: 'Maharashtra', near: ['Mumbai', 'Maharashtra', 'Navi Mumbai', 'Thane', 'Pune'] },
  { re: /^(pune)$/i, city: 'Pune', state: 'Maharashtra', near: ['Pune', 'Maharashtra', 'Mumbai'] },
  { re: /^(delhi|new delhi|gurgaon|gurugram|noida|ghaziabad|faridabad|delhi ncr|ncr)$/i, city: 'Delhi', state: 'Delhi', near: ['Delhi', 'New Delhi', 'Gurugram', 'Gurgaon', 'Noida', 'NCR'] },
  { re: /^(kolkata|calcutta)$/i, city: 'Kolkata', state: 'West Bengal', near: ['Kolkata', 'West Bengal'] },
  { re: /^(kochi|cochin|trivandrum|thiruvananthapuram)$/i, city: 'Kochi', state: 'Kerala', near: ['Kochi', 'Kerala', 'Thiruvananthapuram', 'Trivandrum'] },
  { re: /^(ahmedabad)$/i, city: 'Ahmedabad', state: 'Gujarat', near: ['Ahmedabad', 'Gujarat', 'Gandhinagar'] },
  { re: /^(jaipur)$/i, city: 'Jaipur', state: 'Rajasthan', near: ['Jaipur', 'Rajasthan'] },
  { re: /^(india)$/i, city: '', state: '', near: [] },
]


// ---------- Does this person work at the company now? ----------
// Google shows LinkedIn profiles as "Name - Headline - Current company | LinkedIn", and the snippet often reads
// "Experience: Current company". A company named only in past jobs, comments or an agency's client list doesn't count.
const SUFFIX = /\b(inc|incorporated|llc|ltd|limited|pvt|private|plc|corp|corporation|co|company|gmbh|technologies|technology|tech|labs|software|solutions|services|india|global|group|systems)\b\.?/g
const norm = (s) => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(SUFFIX, ' ').replace(/[^a-z0-9]+/g, ' ').trim()
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
function sameCompany(text, company) {
  const a = norm(text)
  const b = norm(company)
  if (!a || !b) return false
  if (a === b) return true
  // Whole words either way: "HackerRank" in "HackerRank India", never "Rank" inside "HackerRank".
  const has = (hay, needle) => needle.length >= 3 && new RegExp('(^| )' + escapeRe(needle) + '( |$)').test(hay)
  return has(a, b) || (b.split(' ').length > 1 && has(b, a))
}
function worksThereNow(o, company) {
  const title = String(o.title || '').replace(/\s*[|\-–]\s*LinkedIn.*$/i, '').trim()
  const snippet = String(o.snippet || '')
  const parts = title.split(/\s+[-–|]\s+/).map((x) => x.trim()).filter(Boolean)
  const noPast = (t) => t.replace(/\b(ex|former(ly)?|previously|past)\b[\s\-:@]*(at\s+)?[^|·,]*/gi, ' ')
  const last = parts.length >= 2 ? noPast(parts[parts.length - 1]) : ''
  const first = escapeRe(norm(company).split(' ')[0] || company)
  const past = new RegExp('\\b(ex[- ]?|former(ly)?( at)?|previously( at)?|alumni( of)?)\\s*@?\\s*' + first, 'i')
  // "Ex-HackerRank" alone doesn't count; "Ex-Google, now at HackerRank" still does (checked below).
  if ((past.test(title) || past.test(snippet)) && !sameCompany(last, company)) return false
  // 1) The current company LinkedIn puts last in the title.
  if (last && sameCompany(last, company)) return true
  // 2) "Experience: Company" in the profile snippet.
  const exp = snippet.match(/Experience:\s*([^·|\n]+)/i)
  if (exp && sameCompany(exp[1], company)) return true
  // 3) "Recruiter at Company" or "Designer @ Company" in the headline.
  const at = noPast(title).match(/(?:\bat\b|@)\s*([^,|·\-–]+)/i)
  if (at && sameCompany(at[1], company)) return true
  return false
}


// The person's job has to fit the list: a "Recruiters" list wants recruiting or talent people, not interns or engineers.
const RECRUIT = /recruit|talent|hiring|acquisition|\bta\b|\bhr\b|human resources|people (partner|team|programs|ops|operations)|sourcer/i
function roleFits(o, role) {
  const text = `${o.title || ''} ${o.snippet || ''}`
  if (/recruit|talent|hiring|hr/i.test(role)) return RECRUIT.test(text) && !/\b(student|intern|ambassador)\b/i.test(String(o.title || ''))
  const words = role.toLowerCase().split(/[^a-z0-9+#]+/).filter((w) => w.length > 2 && !/^(and|the|for|senior|lead|head|manager|of)$/.test(w))
  return !words.length || words.some((w) => text.toLowerCase().includes(w))
}

async function serper(key, q) {
  const r = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ q, num: 10 }),
  })
  if (!r.ok) { const e = new Error('search'); e.status = r.status; throw e }
  return (await r.json()).organic || []
}

/** Where a result says the person is, from LinkedIn's "Chennai, Tamil Nadu, India · 500+ connections" style text. */
function placeOf(text, region) {
  const t = String(text || '')
  const has = (word) => new RegExp('\\b' + word + '\\b', 'i').test(t)
  if (region?.city) {
    const home = [region.city, 'Bangalore', 'Madras'].filter((n) => region.near.includes(n) || n === region.city)
    if (home.some(has)) return { place: `${region.city}, ${region.state}`, near: 'city' }
    const close = region.near.find((n) => n !== region.state && has(n))
    if (close) return { place: `${close}, ${region.state}`, near: 'state' }
    if (has(region.state)) return { place: region.state, near: 'state' }
  }
  const m = t.match(/\b(Chennai|Bengaluru|Bangalore|Hyderabad|Mumbai|Pune|Delhi|New Delhi|Gurugram|Gurgaon|Noida|Kolkata|Kochi|Coimbatore|Ahmedabad|Jaipur|Thiruvananthapuram)\b/i)
  return m ? { place: m[1] } : {}
}

export default async function handler(req, res) {
  const origin = req.headers.origin || ''
  if (ALLOWED.some((r) => r.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
  }
  if (req.method === 'OPTIONS') return res.status(204).end()

  const key = process.env.SERPER_API_KEY
  if (!key) return res.status(503).json({ error: 'not-configured' })

  const company = clean(req.query.company)
  const role = clean(req.query.role)
  if (!company || !role) return res.status(400).json({ error: 'company and role are required' })

  const cityIn = clean(req.query.city).slice(0, 40)
  const region = cityIn ? REGIONS.find((g) => g.re.test(cityIn)) : undefined
  // The city and state terms do the narrowing. (Google's location settings turn results into opaque redirect links.)
  const base = `site:linkedin.com/in "${role}" ("at ${company}" OR "@ ${company}" OR "Experience: ${company}" OR "- ${company}")`

  try {
    // 1) Your city and the area around it. 2) Anyone in India, to fill the list.
    const batches = []
    if (region?.city) batches.push(await serper(key, `${base} (${region.near.map((n) => `"${n}"`).join(' OR ')})`))
    if (!batches.length || batches[0].length < 6) batches.push(await serper(key, base))
    const seen = new Set()
    const people = []
    for (const o of batches.flat()) {
      const m = String(o.link || '').match(/^https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([^/?#]+)/i)
      if (!m || seen.has(m[1].toLowerCase())) continue
      const { name, headline } = parseTitle(o.title)
      if (!name || /linkedin/i.test(name) || name.length > 60) continue
      if (!worksThereNow(o, company) || !roleFits(o, role)) continue
      seen.add(m[1].toLowerCase())
      const where = placeOf(`${o.title} ${o.snippet} ${(o.attributes && JSON.stringify(o.attributes)) || ''}`, region)
      people.push({ name, headline, url: `https://www.linkedin.com/in/${m[1]}`, snippet: String(o.snippet || '').slice(0, 160), ...where })
    }
    // Nearest first: your city, then your state, then everyone else; keep Google's order within each.
    const rank = (p) => (p.near === 'city' ? 0 : p.near === 'state' ? 1 : 2)
    people.sort((x, y) => rank(x) - rank(y))
    people.splice(6)
    if (people.length) {
      const photos = await findPhotos(key, people, company)
      photos.forEach((u, i) => { if (u) people[i].photo = u })
    }
    // Same search from anyone is served from Vercel's edge cache for a day, which saves free searches.
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800')
    return res.status(200).json({ people })
  } catch (e) {
    if (e?.status === 429 || e?.status === 403) return res.status(429).json({ error: 'search-failed' })
    return res.status(502).json({ error: 'search-failed' })
  }
}
