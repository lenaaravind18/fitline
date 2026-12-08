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
  const base = `site:linkedin.com/in "${company}" "${role}"`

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
