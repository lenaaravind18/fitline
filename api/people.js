// GET /api/people?company=Okta&role=recruiter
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

  try {
    const r = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: `site:linkedin.com/in "${company}" "${role}"`, num: 10 }),
    })
    if (!r.ok) return res.status(r.status === 429 || r.status === 403 ? 429 : 502).json({ error: 'search-failed' })
    const data = await r.json()
    const seen = new Set()
    const people = []
    for (const o of data.organic || []) {
      const m = String(o.link || '').match(/^https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([^/?#]+)/i)
      if (!m || seen.has(m[1].toLowerCase())) continue
      const { name, headline } = parseTitle(o.title)
      if (!name || /linkedin/i.test(name) || name.length > 60) continue
      seen.add(m[1].toLowerCase())
      people.push({ name, headline, url: `https://www.linkedin.com/in/${m[1]}`, snippet: String(o.snippet || '').slice(0, 160) })
      if (people.length >= 6) break
    }
    if (people.length) {
      const photos = await findPhotos(key, people, company)
      photos.forEach((u, i) => { if (u) people[i].photo = u })
    }
    // Same search from anyone is served from Vercel's edge cache for a day, which saves free searches.
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800')
    return res.status(200).json({ people })
  } catch {
    return res.status(502).json({ error: 'search-failed' })
  }
}
