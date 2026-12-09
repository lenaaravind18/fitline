// Resume parsing, entirely in the browser: the file never leaves the device.
import { extractSkills, roleFamilies, seniorityOf, norm } from './skills'

export interface Experience { title: string; company?: string; from?: string; to?: string }

export interface Profile {
  name: string
  headline: string
  location: string
  years: number
  skills: string[]
  targetRole: string
  /** More roles you'd take ("Product Designer", "UI/UX Developer"). Jobs matching any of them count as your kind of role. */
  roles?: string[]
  experience: Experience[]
  education: string[]
  regions: ('India' | 'Remote' | 'Anywhere')[]
  minFit: number
  /** Current CTC, in lakhs a year. Optional; also fills application forms. */
  ctc?: number
  /** Lowest pay you'd accept, in lakhs a year: roles that state less are left out. */
  minPay?: number
  /** Notice period, as forms ask it ("Immediate", "30 days"…). */
  notice?: string
  fileName?: string
  /** The resume's own text, kept on the device to build job-specific versions. */
  resumeText?: string
  updatedAt: string
}

/** Reads the file's bytes; falls back to FileReader, which some Android pickers (Drive, Downloads) need. */
async function readBytes(file: File): Promise<Uint8Array> {
  try {
    return new Uint8Array(await file.arrayBuffer())
  } catch {
    return new Promise((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer))
      r.onerror = () => reject(new Error('Your phone did not let the browser read that file. Download it to the phone first, then pick it again.'))
      r.readAsArrayBuffer(file)
    })
  }
}

const isPdfBytes = (b: Uint8Array) => {
  // "%PDF" can sit after a few junk bytes at the start.
  const head = new TextDecoder('latin1').decode(b.subarray(0, 1024))
  return head.includes('%PDF')
}

// The legacy build of pdf.js ships polyfills, so it also runs on older Android Chrome and WebViews.
async function loadPdfJs() {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  return pdfjs
}

export async function fileToText(file: File): Promise<string> {
  const bytes = await readBytes(file)
  if (isPdfBytes(bytes) || file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    const pdfjs = await loadPdfJs()
    // pdf.js takes ownership of the buffer it's given, so hand it a copy.
    const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise
    const pages: string[] = []
    for (let p = 1; p <= Math.min(doc.numPages, 8); p++) {
      const page = await doc.getPage(p)
      const content = await page.getTextContent()
      // Rebuild lines from the text items' y positions. A wide gap inside a line (a right-aligned
      // location or date, a bold skills label) becomes a tab, so the layout can be rebuilt later.
      let lastY: number | null = null
      let prevEnd: number | null = null
      let line = ''
      const lines: string[] = []
      const flush = () => { lines.push(line.trim()); line = ''; prevEnd = null }
      for (const it of content.items as { str: string; transform: number[]; width: number; hasEOL?: boolean }[]) {
        const y = Math.round(it.transform[5])
        if (lastY !== null && Math.abs(y - lastY) > 3) flush()
        if (!it.str.trim()) {
          if (it.hasEOL) { flush(); lastY = null } else if (line && !line.endsWith(' ')) line += ' '
          continue
        }
        const x = it.transform[4]
        const gap = prevEnd !== null ? x - prevEnd : 0
        if (gap > 3.5 && line.trim()) line = line.trimEnd() + '\t' + it.str
        else line += (line && !line.endsWith(' ') && !it.str.startsWith(' ') ? ' ' : '') + it.str
        prevEnd = x + it.width
        lastY = y
        if (it.hasEOL) { flush(); lastY = null }
      }
      if (line.trim()) lines.push(line.trim())
      pages.push(lines.filter(Boolean).join('\n'))
    }
    return pages.join('\n')
  }
  return new TextDecoder().decode(bytes)
}

const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 }
const DATE = String.raw`(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*,?\s*)?((?:19|20)\d{2})|(\d{1,2})\/((?:19|20)\d{2})`
const RANGE = new RegExp(`(?:${DATE})\\s*(?:-|–|—|to|till|until)\\s*(?:(present|current|now|today|till date|date)|(?:${DATE}))`, 'gi')

function toMonths(mon: string | undefined, yr: string | undefined, mm?: string, yy?: string) {
  if (yy) return +yy * 12 + (+(mm || 1) - 1)
  if (!yr) return null
  return +yr * 12 + (mon ? MONTHS[mon.toLowerCase().slice(0, 3)] ?? 0 : 0)
}

/** Total professional experience from date ranges (overlaps merged), or a stated "N years". */
export function yearsOfExperience(text: string, eduLines: Set<number>, lines: string[]): number {
  const stated = text.toLowerCase().match(/(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years|yrs)(?:\s+of)?\s+(?:\w+\s){0,3}?experience/)
  const now = new Date()
  const nowM = now.getFullYear() * 12 + now.getMonth()
  const spans: [number, number][] = []
  lines.forEach((ln, i) => {
    if (eduLines.has(i)) return
    for (const m of ln.matchAll(RANGE)) {
      const a = toMonths(m[1], m[2], m[3], m[4])
      const b = m[5] ? nowM : toMonths(m[6], m[7], m[8], m[9])
      if (a !== null && b !== null && b >= a && b - a < 12 * 40 && a > 1980 * 12) spans.push([a, Math.min(b, nowM)])
    }
  })
  spans.sort((x, y) => x[0] - y[0])
  let total = 0
  let cur: [number, number] | null = null
  for (const s of spans) {
    if (!cur || s[0] > cur[1]) { if (cur) total += cur[1] - cur[0]; cur = [...s] }
    else cur[1] = Math.max(cur[1], s[1])
  }
  if (cur) total += cur[1] - cur[0]
  const fromDates = Math.round((total / 12) * 10) / 10
  if (stated) return Math.max(+stated[1], fromDates)
  return fromDates
}

const SECTION = /^(skills|technical skills|core skills|key skills|tech stack|technologies|tools|competencies|core competencies|experience|work experience|professional experience|employment|employment history|work history|education|academic|academics|qualifications|projects|personal projects|certifications|certificates|achievements|awards|summary|profile|professional summary|objective|career objective|about me|languages|interests|hobbies|publications|internships?)\s*:?$/i

const CITIES = ['Bengaluru', 'Bangalore', 'Hyderabad', 'Pune', 'Mumbai', 'Gurugram', 'Gurgaon', 'Chennai', 'Noida', 'New Delhi', 'Delhi', 'Kolkata', 'Ahmedabad', 'Kochi', 'Coimbatore', 'Jaipur', 'Chandigarh', 'Trivandrum', 'Indore', 'Mysuru', 'Remote', 'London', 'Singapore', 'Dubai', 'Berlin', 'San Francisco', 'New York', 'Toronto']

export function parseResume(text: string, fileName?: string): Profile {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean)

  // Sections
  const sections: Record<string, number[]> = {}
  let current = 'header'
  lines.forEach((ln, i) => {
    const h = ln.replace(/[^a-z &]/gi, '').trim()
    if (ln.length < 40 && SECTION.test(h)) { current = h.toLowerCase(); return }
    ;(sections[current] ||= []).push(i)
  })
  const linesOf = (re: RegExp) => Object.entries(sections).filter(([k]) => re.test(k)).flatMap(([, v]) => v)
  const skillIdx = linesOf(/skill|tech|tool|competenc/)
  const expIdx = linesOf(/experience|employment|work history|internship/)
  const eduIdx = new Set(linesOf(/education|academic|qualification/))

  // Name: first short line with 2–4 capitalised words and no digits or @.
  const name = lines.slice(0, 6).find((l) => /^[A-Za-z][A-Za-z.' -]{2,40}$/.test(l) && l.split(' ').length <= 4 && l.split(' ').length >= 1 && !SECTION.test(l)) || ''

  // Skills: strict everywhere, plus the short ambiguous ones inside a skills section.
  const skills = extractSkills(text, true)
  if (skillIdx.length) for (const s of extractSkills(skillIdx.map((i) => lines[i]).join(', '), false)) skills.add(s)

  // Experience entries: lines in the experience section that look like a job title.
  const experience: Experience[] = []
  const titleRe = /(engineer|developer|analyst|scientist|manager|designer|consultant|intern|lead|architect|specialist|associate|executive|officer|administrator|recruiter|accountant|tester|qa|sde|director|head|coordinator|representative|advisor|strategist|writer|marketer|product owner)/i
  for (const i of expIdx) {
    const ln = lines[i]
    if (ln.length > 110 || /^[•\-*▪●◦]/.test(ln)) continue
    if (!titleRe.test(ln)) continue
    const dates = [...ln.matchAll(RANGE)][0]
    const clean = ln.replace(RANGE, '').replace(/[|·•,–—-]+\s*$/, '').trim()
    const [title, company] = clean.split(/\s+(?:at|@)\s+|\s*[|,·–—]\s*/)
    if (title && title.length < 70) experience.push({ title: title.trim(), company: company?.trim(), from: dates?.[2] || dates?.[4], to: dates?.[5] ? 'Present' : dates?.[7] || dates?.[9] })
    if (experience.length >= 6) break
  }
  if (!experience.length) {
    // Fall back to any title-like line near a date range.
    lines.forEach((ln, i) => {
      if (experience.length < 4 && !eduIdx.has(i) && titleRe.test(ln) && ln.length < 90 && RANGE.test(ln + ' ' + (lines[i + 1] || ''))) {
        experience.push({ title: ln.replace(RANGE, '').split(/[|,·–—]/)[0].trim() })
      }
      RANGE.lastIndex = 0
    })
  }

  const education = [...eduIdx].map((i) => lines[i]).filter((l) => /(b\.?\s?tech|b\.?e\b|bachelor|master|m\.?\s?tech|mba|b\.?sc|m\.?sc|bca|mca|b\.?com|m\.?com|ph\.?d|diploma|university|college|institute)/i.test(l)).slice(0, 3)

  const years = yearsOfExperience(text, eduIdx, lines)
  const headerText = lines.slice(0, 10).join(' ')
  const location = CITIES.find((c) => new RegExp(`\\b${c}\\b`, 'i').test(headerText)) || CITIES.find((c) => new RegExp(`\\b${c}\\b`, 'i').test(text)) || ''

  const latest = experience[0]?.title || ''
  const summaryLine = lines.slice(1, 5).find((l) => titleRe.test(l) && l.length < 80 && !/@|\d{5}/.test(l))
  const targetRole = cleanRole(latest || summaryLine || guessRoleFromSkills([...skills]))
  const yrs = years ? `${years < 1 ? '<1' : Math.round(years)} yr${Math.round(years) === 1 ? '' : 's'}` : 'Early career'

  return {
    name: titleCase(name) || 'You',
    headline: [targetRole, yrs, location === 'Remote' ? '' : location].filter(Boolean).join(' · '),
    location: location === 'Bangalore' ? 'Bengaluru' : location === 'Gurgaon' ? 'Gurugram' : location,
    years,
    skills: [...skills],
    targetRole,
    experience,
    education,
    regions: ['India', 'Remote'],
    minFit: 60,
    fileName,
    resumeText: text.slice(0, 20000),
    updatedAt: new Date().toISOString(),
  }
}

function titleCase(s: string) {
  return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
}

function cleanRole(s: string) {
  return s.replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim().slice(0, 60)
}

function guessRoleFromSkills(skills: string[]) {
  const has = (...n: string[]) => n.some((x) => skills.includes(x))
  if (has('PyTorch', 'TensorFlow', 'Deep Learning', 'LLMs')) return 'Machine Learning Engineer'
  if (has('Airflow', 'Spark', 'dbt', 'ETL')) return 'Data Engineer'
  if (has('Power BI', 'Tableau', 'Excel') && has('SQL')) return 'Data Analyst'
  if (has('Kubernetes', 'Terraform', 'CI/CD')) return 'DevOps Engineer'
  if (has('React', 'Angular', 'Vue.js') && has('Node.js', 'Django', 'Spring')) return 'Full Stack Developer'
  if (has('React', 'Angular', 'Vue.js')) return 'Frontend Developer'
  if (has('Android', 'iOS', 'Flutter', 'React Native')) return 'Mobile Developer'
  if (has('Figma', 'UX Design')) return 'Product Designer'
  if (has('Product Management')) return 'Product Manager'
  if (has('SAP')) return 'SAP Consultant'
  if (has('Java', 'Python', 'Go', 'Node.js')) return 'Software Engineer'
  return ''
}

/** Spells out short role names so they match job titles: "PM" -> "Product Manager". */
export function expandRole(role: string) {
  return role.replace(/PMs?/g, 'Product Manager').replace(/TPM/g, 'Technical Program Manager').replace(/SDE/gi, 'Software Engineer')
}

/** Every role the user wants: the main one first, then the extras, without repeats. */
export function allRoles(p: Profile) {
  const seen = new Set<string>()
  return [p.targetRole, ...(p.roles || [])].map((r) => r.trim()).filter((r) => r && !seen.has(r.toLowerCase()) && seen.add(r.toLowerCase()))
}

export function profileFamilies(p: Profile) {
  const fams = new Set<string>(roleFamilies(p.targetRole))
  for (const r of p.roles || []) roleFamilies(expandRole(r)).forEach((f) => fams.add(f))
  for (const e of p.experience.slice(0, 2)) roleFamilies(e.title).forEach((f) => fams.add(f))
  return [...fams]
}

export function profileSeniority(p: Profile) {
  return seniorityOf(p.targetRole)
}

export { norm }
