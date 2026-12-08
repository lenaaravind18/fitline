import { Bookmark, BookmarkCheck, Briefcase, Building2, Check, Clock, Copy, ExternalLink, MapPin, Plus } from './icons'
import { useEffect, useMemo, useState } from 'react'
import { loadDescription, type Job } from '../lib/jobs'
import type { Fit } from '../lib/match'
import { timeAgo } from '../lib/match'
import { STAGES, useStore } from '../lib/store'
import { ApplyKit } from './ApplyKit'
import { Select } from './Dropdown'
import { DescriptionSkeleton } from './Skeletons'
import { Bar, CompanyLogo, FitRing } from './ui'

const ALLOWED = new Set(['P', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'STRONG', 'B', 'EM', 'I', 'BR', 'A', 'DIV', 'SPAN', 'U'])

/** Job descriptions come from other sites: keep only plain formatting tags, drop every attribute but safe links. */
export function sanitize(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const walk = (el: Element) => {
    for (const child of [...el.children]) {
      if (!ALLOWED.has(child.tagName)) {
        if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'IMG', 'SVG', 'VIDEO'].includes(child.tagName)) child.remove()
        else { walk(child); child.replaceWith(...child.childNodes) }
        continue
      }
      const href = child.tagName === 'A' ? child.getAttribute('href') : null
      for (const a of [...child.attributes]) child.removeAttribute(a.name)
      if (href && /^https?:\/\//i.test(href)) {
        child.setAttribute('href', href)
        child.setAttribute('target', '_blank')
        child.setAttribute('rel', 'noopener noreferrer nofollow')
      }
      walk(child)
    }
  }
  walk(doc.body)
  return doc.body.innerHTML
}

// One request per job, shared by the detail pane and the right-hand apply panel.
const descriptions = new Map<string, Promise<string>>()

/** The job's full description, loaded once. */
export function useDescription(job: Job) {
  const [html, setHtml] = useState<string | undefined>(job.html)
  const [descState, setDescState] = useState<'idle' | 'loading' | 'error'>('idle')
  useEffect(() => {
    setHtml(job.html)
    setDescState('idle')
    if (job.html) return
    let live = true
    setDescState('loading')
    let p = descriptions.get(job.id)
    if (!p) { p = loadDescription(job); descriptions.set(job.id, p); p.catch(() => descriptions.delete(job.id)) }
    p.then((h) => live && (setHtml(h), setDescState('idle'))).catch(() => live && setDescState('error'))
    return () => { live = false }
  }, [job])
  return { html, descState }
}

/** `rail`: on wide screens the resume and people sit in a third column, so they're hidden here. */
export function JobDetail({ job, fit, phone = false, rail = false }: { job: Job; fit: Fit; phone?: boolean; rail?: boolean }) {
  const { tracked, track, profile, setProfile } = useStore()
  const { html, descState } = useDescription(job)
  const t = tracked[job.id]

  const safe = useMemo(() => (html ? sanitize(html) : ''), [html])

  const addSkill = (s: string) => {
    if (!profile || profile.skills.includes(s)) return
    setProfile({ ...profile, skills: [...profile.skills, s], updatedAt: new Date().toISOString() })
  }

  const expText = job.expMin !== undefined ? (job.expMax !== undefined ? `${job.expMin}–${job.expMax} years` : `${job.expMin}+ years`) : `${job.seniority} level`

  return (
    <div className="fade-in">
      <div className="p-4 pb-4 sm:p-5">
        <div className="flex items-start gap-3">
          <CompanyLogo name={job.company} domain={job.domain} size={56} />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-semibold text-soft">{job.company}</p>
            <h1 className="text-[21px] leading-tight font-bold tracking-tight">{job.title}</h1>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {job.location}
              {job.postedAt && <> · {timeAgo(job.postedAt)}</>}
            </p>
          </div>
        </div>

        <ul className="mt-4 space-y-1.5 text-[13.5px] text-soft">
          <li className="flex items-center gap-2"><Briefcase className="size-4 text-muted-foreground" />{[job.type, job.seniority !== 'Mid' ? job.seniority : null, expText].filter(Boolean).join(' · ')}</li>
          {job.department && <li className="flex items-center gap-2"><Building2 className="size-4 text-muted-foreground" />{job.department}</li>}
          <li className="flex items-center gap-2"><MapPin className="size-4 text-muted-foreground" />{job.remote ? 'Remote friendly' : job.india ? 'On-site or hybrid in India' : 'On-site or hybrid'}</li>
          <li className="flex items-center gap-2"><Clock className="size-4 text-muted-foreground" />First seen {timeAgo(job.firstSeen)} on the company's {job.source === 'remotive' || job.source === 'arbeitnow' ? 'job board listing' : 'careers page'}</li>
        </ul>

        <div className={`mt-4 flex flex-wrap items-center gap-2 ${phone ? 'hidden' : ''}`}>
          <a href={job.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary" onClick={() => !t && track(job, 'Applied', fit.overall)}>
            Apply on company site <ExternalLink className="size-4" />
          </a>
          <button type="button" className="btn btn-outline" onClick={() => track(job, t ? null : 'Saved', fit.overall)} aria-pressed={!!t}>
            {t ? <BookmarkCheck className="size-4 text-primary" /> : <Bookmark className="size-4" />}
            {t ? 'Saved' : 'Save'}
          </button>
          {t && (
            <div className="ml-auto flex items-center gap-2 text-[13px] text-muted-foreground">
              Stage
              <Select size="sm" label="Stage" value={t.stage} onChange={(v) => track(job, v)} options={STAGES.map((s) => ({ value: s, label: s }))} align="end" className="min-w-[124px]" />
            </div>
          )}
        </div>
      </div>

      {/* Why this fits */}
      <div className="mx-4 mb-5 rounded-xl border border-border bg-background/60 p-4 sm:mx-5">
        <div className="mb-4 flex items-center gap-4">
          <FitRing value={fit.overall} size={72} stroke={6} />
          <div>
            <p className="text-[13px] font-medium text-muted-foreground">Why this fits</p>
            <p className="text-[15px] font-bold">{fit.overall >= 75 ? 'Strong match' : fit.overall >= 55 ? 'Good match with gaps' : 'Stretch role'}</p>
            <p className="text-[12.5px] text-muted-foreground">Skills 45% · Experience 25% · Role 30%</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Bar label="Skills" value={fit.skills} />
          <Bar label="Experience" value={fit.experience} />
          <Bar label="Role alignment" value={fit.role} />
        </div>
        <ul className="mt-4 space-y-1 text-[13px] text-soft">
          {fit.reasons.map((r) => <li key={r} className="flex gap-2.5"><span className="mt-[7px] size-1 shrink-0 rounded-full bg-[var(--soft)]" aria-hidden="true" />{r}</li>)}
        </ul>
        {(fit.matched.length > 0 || fit.missing.length > 0) && (
          <>
            <p className="mt-4 mb-2 text-[13px] font-medium text-muted-foreground">Skills mentioned in this job post</p>
            <div className="flex flex-wrap gap-1.5">
              {fit.matched.map((s) => <span key={s} className="tag tag-green">{s}</span>)}
              {fit.missing.map((s) => (
                <button key={s} type="button" onClick={() => addSkill(s)} className="tag tag-neutral hover:border-primary" title="Add to your profile if you have this skill">
                  {s} <span className="text-muted-foreground">· not in your resume</span> <Plus className="size-3" />
                </button>
              ))}
            </div>
            {fit.missing.length > 0 && <p className="mt-2 text-[12px] text-muted-foreground">Have one of these? Tap it to add it to your profile and your scores update.</p>}
          </>
        )}
      </div>

      {profile && <div className={rail ? 'xl:hidden' : ''}><ApplyKit job={job} fit={fit} profile={profile} html={html} /></div>}

      <div className="border-t border-border p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[16px] font-bold">About the job</h2>
          {descState === 'idle' && safe && <CopyDescription job={job} html={safe} />}
        </div>
        {descState === 'loading' && <DescriptionSkeleton />}
        {descState === 'error' && <p className="text-[13.5px] text-muted-foreground">Couldn't load the description. <a className="text-primary underline" href={job.url} target="_blank" rel="noopener noreferrer">Read it on the company site</a>.</p>}
        {descState === 'idle' && safe && <div className="prose-job" dangerouslySetInnerHTML={{ __html: safe }} />}
      </div>

      {phone && (
        <div className="sticky bottom-0 z-10 border-t border-border bg-card/90 px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] backdrop-blur-xl">
          {t && (
            <div className="no-scrollbar -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4" role="radiogroup" aria-label="Stage">
              {STAGES.map((s) => (
                <button key={s} type="button" role="radio" aria-checked={t.stage === s} onClick={() => track(job, s)} className={`btn btn-sm shrink-0 !h-8 ${t.stage === s ? 'btn-primary' : 'btn-outline'}`}>{s}</button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <button type="button" className="btn btn-outline !h-12 !px-4" onClick={() => track(job, t ? null : 'Saved', fit.overall)} aria-pressed={!!t} aria-label={t ? 'Remove from tracker' : 'Save'}>
              {t ? <BookmarkCheck className="size-5 text-primary" /> : <Bookmark className="size-5" />}
            </button>
            <a href={job.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary !h-12 flex-1 text-[15px]" onClick={() => !t && track(job, 'Applied', fit.overall)}>
              Apply on company site <ExternalLink className="size-4" />
            </a>
          </div>
        </div>
      )}
    </div>
  )
}

/** Description as readable text: paragraphs and headings on their own lines, list items as bullets. */
function toPlainText(html: string) {
  const root = new DOMParser().parseFromString(html, 'text/html').body
  const out: string[] = []
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) { out.push((n.textContent || '').replace(/\s+/g, ' ')); return }
    if (!(n instanceof HTMLElement)) return
    const tag = n.tagName
    if (tag === 'BR') { out.push('\n'); return }
    const block = /^(P|DIV|H[1-6]|UL|OL)$/.test(tag)
    if (block) out.push('\n\n')
    if (tag === 'LI') out.push('\n• ')
    n.childNodes.forEach(walk)
    if (block) out.push('\n\n')
  }
  root.childNodes.forEach(walk)
  return out.join('').replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** Copies the job post: title, company, location and link on top, then the description. */
function CopyDescription({ job, html }: { job: Job; html: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  const copy = async () => {
    const head = `${job.title}
${job.company} · ${job.location}
${job.url}`
    const text = `${head}

${toPlainText(html)}`
    const rich = `<h2>${escapeHtml(job.title)}</h2><p>${escapeHtml(job.company)} · ${escapeHtml(job.location)}<br><a href="${escapeHtml(job.url)}">${escapeHtml(job.url)}</a></p>${html}`
    try {
      // Rich copy keeps headings and bullets when pasted into Docs, Word or Notion; plain text everywhere else.
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([rich], { type: 'text/html' }) })])
      } catch {
        await navigator.clipboard.writeText(text)
      }
      setState('done')
    } catch {
      try {
        const t = document.createElement('textarea')
        t.value = text
        t.style.position = 'fixed'
        t.style.opacity = '0'
        document.body.appendChild(t)
        t.select()
        const ok = document.execCommand('copy')
        t.remove()
        setState(ok ? 'done' : 'failed')
      } catch { setState('failed') }
    }
    setTimeout(() => setState('idle'), 1800)
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label="Copy job description"
      title="Copy job description"
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] leading-none font-medium transition-[background-color,color,box-shadow] duration-150 ease-power3-out ${state === 'done' ? 'bg-[var(--tag-green-bg)] text-[var(--tag-green-text)]' : 'bg-secondary text-secondary-foreground shadow-raised hover:bg-muted'}`}
    >
      {state === 'done' ? <Check className="size-4" /> : <Copy className="size-4" />}
      <span aria-live="polite">{state === 'done' ? 'Copied' : state === 'failed' ? 'Copy failed' : 'Copy'}</span>
    </button>
  )
}

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)

