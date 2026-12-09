// GET /api/bigco?kind=workday&host=accenture.wd103.myworkdayjobs.com&tenant=accenture&site=AccentureCareers&q=Product%20Designer
// GET /api/bigco?kind=ibm&q=Product%20Designer
// GET /api/bigco?kind=adzuna&q=Product%20Designer  (Adzuna India; needs ADZUNA_APP_ID and ADZUNA_APP_KEY)
// Large employers publish jobs on Workday or their own search API. Those don't allow browser
// requests from other sites, so this function fetches them and returns India roles for one search.
// Results are cached at Vercel's edge for six hours, so each company is asked rarely.

const ALLOWED = [/^https:\/\/(fitline-nu|nxtrole-app)\.vercel\.app$/, /^https:\/\/fitline-[\w-]+-lena-aravinds-projects\.vercel\.app$/, /^https?:\/\/localhost(:\d+)?$/, /^capacitor:\/\/localhost$/]
const WD_HOST = /^[a-z0-9-]+\.wd\d{1,3}\.myworkdayjobs\.com$/
const clean = (s, n = 80) => String(s || '').replace(/[\n\r"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n)
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; nxtrole job search)', Accept: 'application/json' }

async function pool(items, n, fn) {
  const out = []
  let i = 0
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch(() => undefined) }
  }))
  return out
}

async function workday(host, tenant, site, q) {
  const base = `https://${host}/wday/cxs/${tenant}/${site}`
  const list = []
  for (const offset of [0, 20]) {
    const r = await fetch(`${base}/jobs`, { method: 'POST', headers: { ...UA, 'Content-Type': 'application/json' }, body: JSON.stringify({ appliedFacets: {}, limit: 20, offset, searchText: `${q} India` }) })
    if (!r.ok) { if (!list.length) throw new Error(`workday ${r.status}`); break }
    const d = await r.json()
    list.push(...(d.jobPostings || []))
    if ((d.jobPostings || []).length < 20) break
  }
  // Details give the full description and real locations ("2 Locations" in the list).
  const details = await pool(list.slice(0, 30), 5, async (p) => {
    const r = await fetch(`${base}${p.externalPath}`, { headers: UA })
    return r.ok ? (await r.json()).jobPostingInfo : undefined
  })
  return list.slice(0, 30).map((p, i) => {
    const d = details[i] || {}
    const locs = [d.location || p.locationsText, ...(d.additionalLocations || [])].filter(Boolean)
    return {
      id: String(d.jobReqId || p.bulletFields?.[0] || p.externalPath).slice(0, 80),
      title: d.title || p.title,
      location: [...new Set(locs)].join(' · '),
      url: d.externalUrl || `https://${host}/${site}${p.externalPath}`,
      postedAt: d.startDate || undefined,
      type: d.timeType || undefined,
      html: d.jobDescription || '',
    }
  }).filter((j) => /india|bengaluru|bangalore|hyderabad|chennai|mumbai|pune|delhi|gurgaon|gurugram|noida|kolkata|ahmedabad|kochi|coimbatore|jaipur|remote/i.test(j.location))
}

async function ibm(q) {
  const body = {
    appId: 'careers', scopes: ['careers2'], size: 60,
    query: { bool: { must: [{ simple_query_string: { query: q, fields: ['title^3', 'description^2', 'body'] } }] } },
    post_filter: { term: { field_keyword_05: 'India' } },
    _source: ['title', 'url', 'body', 'dcdate', 'field_keyword_08', 'field_keyword_17', 'field_keyword_19'],
  }
  const r = await fetch('https://www-api.ibm.com/search/api/v2', { method: 'POST', headers: { ...UA, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`ibm ${r.status}`)
  const d = await r.json()
  return (d.hits?.hits || []).map((h) => h._source).filter(Boolean).map((s) => ({
    id: (String(s.url).match(/jobId=(\d+)/) || [])[1] || clean(s.title, 60),
    title: s.title,
    location: [s.field_keyword_19, s.field_keyword_17].filter(Boolean).join(' · '),
    url: s.url,
    postedAt: s.dcdate,
    department: s.field_keyword_08,
    html: String(s.body || '').split(/\n{2,}/).map((p) => `<p>${p.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c])}</p>`).join(''),
  }))
}

// Adzuna gathers Indian job boards and company sites. Free key: developer.adzuna.com.
async function adzuna(q) {
  const id = process.env.ADZUNA_APP_ID, key = process.env.ADZUNA_APP_KEY
  if (!id || !key) return []
  const esc = (t) => String(t || '').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c])
  const pages = await pool([1, 2], 2, async (p) => {
    const r = await fetch(`https://api.adzuna.com/v1/api/jobs/in/search/${p}?${new URLSearchParams({ app_id: id, app_key: key, what: q, results_per_page: '50', 'content-type': 'application/json' })}`, { headers: UA })
    if (!r.ok) throw new Error(`adzuna ${r.status}`)
    return (await r.json()).results || []
  })
  if (!pages[0]) throw new Error('adzuna failed')
  return pages.flat().filter(Boolean).map((x) => ({
    id: String(x.id),
    title: clean(x.title, 120),
    company: clean(x.company?.display_name, 60) || 'Company not named',
    location: /india/i.test(x.location?.display_name || '') ? x.location.display_name : [x.location?.display_name, 'India'].filter(Boolean).join(', '),
    url: x.redirect_url,
    postedAt: x.created,
    type: x.contract_time ? x.contract_time.replace('_', '-') : undefined,
    department: x.category?.label,
    html: `<p>${esc(x.description)}</p>`,
  }))
}

export default async function handler(req, res) {
  const origin = req.headers.origin || ''
  if (ALLOWED.some((r) => r.test(origin))) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin') }
  if (req.method === 'OPTIONS') return res.status(204).end()
  const q = clean(req.query.q, 60)
  if (!q) return res.status(400).json({ error: 'q is required' })
  try {
    let jobs
    if (req.query.kind === 'workday') {
      const host = clean(req.query.host), tenant = clean(req.query.tenant, 40), site = clean(req.query.site, 60)
      if (!WD_HOST.test(host) || !/^[\w-]+$/.test(tenant) || !/^[\w-]+$/.test(site)) return res.status(400).json({ error: 'bad workday board' })
      jobs = await workday(host, tenant, site, q)
    } else if (req.query.kind === 'ibm') {
      jobs = await ibm(q)
    } else if (req.query.kind === 'adzuna') {
      jobs = await adzuna(q)
    } else return res.status(400).json({ error: 'unknown kind' })
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400')
    return res.status(200).json({ jobs })
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e).slice(0, 80) })
  }
}
