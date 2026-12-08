import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { htmlToText, type Job } from '../lib/jobs'
import type { Fit } from '../lib/match'
import { NOTE_LIMIT, outreachFor, type ContactKind, type ContactTarget } from '../lib/outreach'
import type { Profile } from '../lib/parse'
import { cityOf, findPeople, firstNameOf, type PeopleResult, type Person } from '../lib/people'
import { Bone } from './Skeletons'
import '@fontsource/lato/400.css'
import '@fontsource/lato/400-italic.css'
import '@fontsource/lato/700.css'
import { resumeToText, rewriteResume, tailorResume, type Block, type Entry, type TailoredResume } from '../lib/tailor'
import { Check, ChevronRight, Copy, Edit, ExternalLink, Graduation, People, PersonSearch, Search, UserRound, X } from './icons'
import { FileTypeIcon } from './ui'

/** "Get ready to apply": a resume aimed at this job, and people at the company to message. */
export function ApplyKit({ job, fit, profile, html, variant = 'inline' }: { job: Job; fit: Fit; profile: Profile; html?: string; variant?: 'inline' | 'rail' }) {
  const [open, setOpen] = useState(false)
  const jobText = useMemo(() => (html ? htmlToText(html) : job.excerpt), [html, job.excerpt])
  const resume = useMemo(() => tailorResume(profile, job, fit, jobText), [profile, job, fit, jobText])
  const contacts = useMemo(() => outreachFor(profile, job, fit), [profile, job, fit])

  return (
    <section className={variant === 'rail' ? 'p-4' : 'border-t border-border p-4 sm:p-5'} aria-labelledby="apply-kit">
      <h2 id="apply-kit" className="text-[16px] font-bold">Get ready to apply</h2>
      <p className="mt-0.5 text-[13px] text-muted-foreground">Built on your device from your resume and this job post.</p>

      <button type="button" onClick={() => setOpen(true)} className="press mt-4 flex w-full items-center gap-3 rounded-xl border border-border bg-background/60 p-3.5 text-left transition-colors hover:bg-card-hover">
        <PdfIcon className="h-11 w-10 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold">Resume for this job</span>
          <span className="block text-[12.5px] text-muted-foreground">
            Your resume with the {resume.matched.length} skill{resume.matched.length === 1 ? '' : 's'} this post asks for up front
            {resume.moved ? ' and your most relevant points first' : ''}. Save as PDF or Word.
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
      </button>

      <div className="mt-5 flex items-baseline justify-between gap-3">
        <h3 className="text-[14px] font-semibold">People to reach out to</h3>
        <span className="text-[12px] text-muted-foreground">Real profiles from LinkedIn</span>
      </div>
      <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
        {contacts.map((c) => <ContactRow key={c.kind} c={c} city={cityOf(profile.location)} />)}
      </ul>
      <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
        Pick a person and the note is addressed to them. Copy it, open their profile, tap Connect, then Add a note. Free LinkedIn notes are capped at {NOTE_LIMIT} characters.
      </p>

      {open && <ResumeSheet resume={resume} job={job} onClose={() => setOpen(false)} />}
    </section>
  )
}

const KIND_ICON: Record<ContactKind, ReactNode> = {
  recruiter: <PersonSearch className="size-5" />,
  manager: <UserRound className="size-5" />,
  peer: <People className="size-5" />,
  alumni: <Graduation className="size-5" />,
}

type Tab = 'note' | 'message' | 'referral'
const TAB_LABEL: Record<Tab, string> = { note: 'Connection note', message: 'Message', referral: 'Ask for referral' }

/** One kind of contact (recruiters, managers…): expands to real people on LinkedIn and a note addressed to the one you pick. */
export function ContactRow({ c, city, defaultOpen = false }: { c: ContactTarget; city: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const [tab, setTab] = useState<Tab>('note')
  const [note, setNote] = useState(c.note)
  const [msg, setMsg] = useState(c.message)
  const [ref, setRef] = useState(c.referral || '')
  useEffect(() => { setNote(c.note); setMsg(c.message); setRef(c.referral || '') }, [c])
  const text = tab === 'note' ? note : tab === 'message' ? msg : ref
  const setText = tab === 'note' ? setNote : tab === 'message' ? setMsg : setRef
  const tabs: Tab[] = c.referral ? ['note', 'message', 'referral'] : ['note', 'message']
  const over = tab === 'note' && note.length > NOTE_LIMIT
  const [found, setFound] = useState<PeopleResult | undefined>()
  const [picked, setPicked] = useState<Person | undefined>()
  useEffect(() => {
    if (!open || found) return
    let live = true
    findPeople(c.search.company, c.search.role, city).then((r) => {
      if (!live) return
      setFound(r)
      // Address the drafts to the first person straight away; tap another to switch.
      if ('people' in r && r.people[0]) pick(r.people[0])
    })
    return () => { live = false }
  }, [open, found, c.search.company, c.search.role, city])
  const pick = (p: Person) => {
    const next = picked?.url === p.url ? undefined : p
    setPicked(next)
    const greet = (s: string) => s.replace(/^Hi [^,\n]+,/, `Hi ${next ? firstNameOf(next.name) : '[Name]'},`)
    setNote(greet); setMsg(greet); setRef(greet)
  }

  return (
    <li>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 p-3.5 text-left transition-colors hover:bg-card-hover">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-soft">{KIND_ICON[c.kind]}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold">{c.title}</span>
          <span className="block text-[12.5px] leading-snug text-muted-foreground">{c.why}</span>
        </span>
        <ChevronRight className={`size-5 shrink-0 text-muted-foreground transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && (
        <div className="fade-in px-3.5 pb-4">
          <PeopleList result={found} picked={picked} onPick={pick} city={city} />
          <div className="mb-2 inline-flex rounded-lg bg-muted p-0.5 text-[12.5px]" role="tablist">
            {tabs.map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-md px-3 py-1 transition-colors ${tab === t ? 'bg-card font-semibold shadow-sm' : 'text-muted-foreground'}`}>
                {TAB_LABEL[t]}
              </button>
            ))}
          </div>
          <textarea
            aria-label={TAB_LABEL[tab]}
            className="input min-h-[96px] text-[13.5px] leading-relaxed"
            rows={tab === 'note' ? 4 : tab === 'message' ? 9 : 13}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="mt-1 flex justify-between text-[11.5px] text-muted-foreground">
            <span>{picked ? `Addressed to ${firstNameOf(picked.name)}.` : 'Pick a person above, or replace [Name] yourself.'}</span>
            {tab === 'note' && <span className={over ? 'font-semibold text-[var(--tag-red-text)]' : 'tabular-nums'}>{note.length}/{NOTE_LIMIT}</span>}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton text={text} label={tab === 'note' ? 'Copy note' : tab === 'message' ? 'Copy message' : 'Copy referral ask'} />
            {picked ? (
              <a href={picked.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                Open {firstNameOf(picked.name)}'s profile <ExternalLink className="size-4" />
              </a>
            ) : (
              <a href={c.linkedin} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                Search on LinkedIn <ExternalLink className="size-4" />
              </a>
            )}
            <a href={c.google} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
              <Search className="size-4" />More on Google
            </a>
          </div>
        </div>
      )}
    </li>
  )
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

/** Up to six real people for this contact type. Tap one to address the note to them; the arrow opens their LinkedIn. */
function PeopleList({ result, picked, onPick, city }: { result?: PeopleResult; picked?: Person; onPick: (p: Person) => void; city: string }) {
  if (result && 'error' in result && result.error === 'not-configured') return null
  return (
    <div className="mb-4">
      {!result && (
        <div role="status" aria-busy="true" className="space-y-1">
          <span className="sr-only">Finding people on LinkedIn</span>
          {['58%', '44%', '66%'].map((w, i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg p-2" aria-hidden="true">
              <Bone className="size-9 shrink-0 rounded-full" />
              <div className="flex-1 space-y-1.5"><Bone className="h-3.5 w-32" /><Bone className="h-3" style={{ width: w }} /></div>
            </div>
          ))}
        </div>
      )}
      {result && 'error' in result && (
        <p className="rounded-lg bg-muted px-3 py-2.5 text-[12.5px] text-muted-foreground">
          {result.error === 'limit' ? "The free profile searches are used up for now. Use Search on LinkedIn below." : "Couldn't load profiles just now. Use Search on LinkedIn below."}
        </p>
      )}
      {result && 'people' in result && result.people.length === 0 && (
        <p className="rounded-lg bg-muted px-3 py-2.5 text-[12.5px] text-muted-foreground">No public profiles matched. Search on LinkedIn below shows everyone, including private profiles.</p>
      )}
      {result && 'people' in result && result.people.length > 0 && (<>
        {city && result.people.some((p) => p.near) && <p className="mb-1 text-[12px] text-muted-foreground">Closest to {city} first</p>}
        <ul className="divide-y divide-border" aria-label="People on LinkedIn">
          {result.people.map((p) => {
            const on = picked?.url === p.url
            return (
              <li key={p.url} className={`flex items-center gap-2 py-1 transition-colors ${on ? '-mx-2 rounded-xl bg-primary-soft px-2' : ''}`}>
                <button type="button" onClick={() => onPick(p)} aria-pressed={on} aria-label={`${on ? 'Selected: ' : 'Address the note to '}${p.name}`} className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left">
                  <span className="relative shrink-0">
                    <PersonPhoto person={p} size={48} />
                    {on && <span className="absolute -right-0.5 -bottom-0.5 grid size-5 place-items-center rounded-full border-2 border-card bg-primary text-primary-foreground"><Check className="size-3" /></span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[15px] font-semibold">{p.name}</span>
                      <LinkedInMark className="size-3.5 shrink-0" />
                    </span>
                    {p.headline && <span className="line-clamp-2 block text-[13px] leading-snug text-muted-foreground">{p.headline}</span>}
                    {p.place && (
                      <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted-foreground">
                        <span className="truncate">{p.place}</span>
                        {p.near === 'city' && <span className="shrink-0 rounded-full bg-success/15 px-1.5 py-px text-[11px] font-semibold text-success">Near you</span>}
                      </span>
                    )}
                  </span>
                </button>
                <a href={p.url} target="_blank" rel="noopener noreferrer" aria-label={`View ${p.name} on LinkedIn`} className="li-view shrink-0">
                  View
                </a>
              </li>
            )
          })}
        </ul>
      </>)}
    </div>
  )
}

/** A PDF file: white page, folded corner, red PDF label. */
function PdfIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 44" className={className} aria-hidden="true">
      <path d="M8 1.5h17.5L35 11v29a2.5 2.5 0 0 1-2.5 2.5h-24A2.5 2.5 0 0 1 6 40V4a2.5 2.5 0 0 1 2-2.5" fill="#fff" stroke="#d5d9de" strokeWidth="1.2" />
      <path d="M25.5 1.5V9a2 2 0 0 0 2 2H35" fill="#eef0f3" stroke="#d5d9de" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M11 17h18M11 21h18M11 25h12" stroke="#c4c9d0" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="1" y="28" width="26" height="11" rx="2.5" fill="#E5252A" />
      <text x="14" y="36.4" textAnchor="middle" fontSize="8" fontWeight="800" fill="#fff" fontFamily="-apple-system, Inter, Roboto, sans-serif" letterSpacing=".4">PDF</text>
    </svg>
  )
}

/** Round profile picture like LinkedIn's; their initials on grey if there is no photo or it fails to load. */
function PersonPhoto({ person, size }: { person: Person; size: number }) {
  const [failed, setFailed] = useState(false)
  if (person.photo && !failed) {
    return <img src={person.photo} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="rounded-full bg-muted object-cover" style={{ width: size, height: size }} />
  }
  return <span className="grid place-items-center rounded-full bg-[#dfe3e8] font-semibold text-[#56687a] dark:bg-[#38434f] dark:text-[#b0bac5]" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden="true">{initials(person.name)}</span>
}

/** The small LinkedIn "in" square, in LinkedIn blue. */
function LinkedInMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><rect width="24" height="24" rx="4" fill="#0A66C2" /><path fill="#fff" d="M7.1 9.6h-2.6V19h2.6zM5.8 5.4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3M19.5 13.6c0-2.6-.6-4.2-3.4-4.2-1.4 0-2.3.7-2.6 1.4h-.1V9.6h-2.5V19h2.6v-4.6c0-1.2.2-2.4 1.7-2.4s1.5 1.4 1.5 2.5V19h2.6z" /></svg>
  )
}

export function CopyButton({ text, label, className = 'btn btn-outline btn-sm' }: { text: string; label: string; className?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try { await navigator.clipboard.writeText(text) } catch {
          const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove()
        }
        setDone(true); setTimeout(() => setDone(false), 1600)
      }}
    >
      {done ? <Check className="size-4" /> : <Copy className="size-4" />}{done ? 'Copied' : label}
    </button>
  )
}

/* ---------- Tailored resume ---------- */

export function ResumeSheet({ resume: tailored, job, onClose }: { resume: TailoredResume; job: Job; onClose: () => void }) {
  const [version, setVersion] = useState<'tailored' | 'rewritten'>('tailored')
  const [busy, setBusy] = useState(false)
  const rewritten = useMemo(() => rewriteResume(tailored), [tailored])
  const resume = version === 'rewritten' ? rewritten.resume : tailored
  const choose = (v: 'tailored' | 'rewritten') => {
    if (v === version || busy) return
    setBusy(true)
    // Short pause with the page shimmering, so the swap reads as a new version rather than a flicker.
    setTimeout(() => { setVersion(v); setBusy(false) }, v === 'rewritten' ? 1300 : 450)
  }
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = prev }
  }, [onClose])

  const fileBase = `${resume.name} - ${job.company} ${job.title}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').slice(0, 90)

  const downloadWord = () => {
    const body = document.querySelector('#print-resume article')?.outerHTML || ''
    const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${fileBase}</title>
<style>@page Section1{size:595.3pt 841.9pt;margin:40pt 48pt 44pt} div.Section1{page:Section1} body{font-family:Lato,Calibri,Arial,sans-serif;color:#1a1a1a} p{margin:0} table td{padding:0}</style></head><body><div class="Section1">${body}</div></body></html>`
    const url = URL.createObjectURL(new Blob(['﻿', doc], { type: 'application/msword' }))
    const a = document.createElement('a')
    a.href = url; a.download = `${fileBase}.doc`; document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }

  const print = () => {
    const prev = document.title
    document.title = fileBase // browsers use the title as the PDF file name
    window.print()
    setTimeout(() => { document.title = prev }, 500)
  }

  // Rendered at the page root: a parent with a transform (the fade-in) would trap a fixed overlay.
  return createPortal(
    <>
      <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 md:items-center md:p-6" onClick={onClose} role="presentation">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Resume for this job"
          onClick={(e) => e.stopPropagation()}
          className="sheet-in flex h-[100dvh] w-full flex-col overflow-hidden bg-background md:h-[92vh] md:max-w-[860px] md:rounded-2xl md:border md:border-border"
        >
          <header className="flex items-center gap-2 border-b border-border bg-nav px-3 pt-[var(--sat)] md:px-4">
            <div className="flex h-14 min-w-0 flex-1 items-center gap-2">
              <button type="button" onClick={onClose} className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Close"><X className="size-5" /></button>
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-semibold">Resume for {job.company}</p>
                <p className="truncate text-[12px] text-muted-foreground">{job.title}</p>
              </div>
            </div>
            <div className="hidden gap-2 md:flex">
              <CopyButton text={resumeToText(resume)} label="Copy text" />
              <button type="button" className="btn btn-outline btn-sm" onClick={downloadWord}><FileTypeIcon type="docx" size={18} />Word</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={print}><FileTypeIcon type="pdf" size={18} />Save as PDF</button>
            </div>
          </header>

          <div className="scroll-thin flex-1 overflow-y-auto px-3 py-4 md:px-8 md:py-6">
            <div className="mx-auto max-w-[720px]">
              <div className="mb-4 rounded-xl border border-border bg-card p-3.5 text-[13px] leading-relaxed text-soft">
                <p>
                  <span className="font-semibold text-foreground">Made from your own resume.</span> Same sections and wording as your original. In each role, the points that match this post move to the top, and the skill groups it asks for come first. Nothing is made up. Highlighted words match the job post.
                </p>
                {resume.keywordsToConsider.length > 0 && (
                  <p className="mt-2">
                    In the post but not in your resume: {resume.keywordsToConsider.map((k, i) => <span key={k}><b className="font-medium text-foreground">{k}</b>{i < resume.keywordsToConsider.length - 1 ? ', ' : ''}</span>)}. Add any that are true for you before sending.
                  </p>
                )}
                {!resume.fromFullText && (
                  <p className="mt-2 text-[var(--tag-amber-text)]">
                    This uses your saved profile only. <Link to="/welcome" className="font-semibold underline">Upload your resume again</Link> to bring in your bullet points.
                  </p>
                )}
              </div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg bg-muted p-0.5 text-[13px]" role="tablist" aria-label="Resume version">
                  {([['tailored', 'As written'], ['rewritten', 'Rewritten']] as const).map(([v, label]) => (
                    <button key={v} type="button" role="tab" aria-selected={version === v} disabled={busy} onClick={() => choose(v)} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${version === v ? 'bg-card font-semibold shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
                      {v === 'rewritten' && <Edit className="size-4" />}{label}
                    </button>
                  ))}
                </div>
                <p className="text-[12.5px] text-muted-foreground" aria-live="polite">
                  {busy ? (version === 'tailored' ? 'Rewriting your points…' : 'Switching back…') : version === 'rewritten' ? (rewritten.changed ? `${rewritten.changed} point${rewritten.changed === 1 ? '' : 's'} tightened. Same facts, stronger verbs, no filler.` : 'Your points already read well. Nothing to change.') : 'Your own wording, reordered for this job.'}
                </p>
              </div>
              <div className="rounded-lg bg-white p-6 text-[#1a1a1a] shadow-[0_1px_3px_rgba(0,0,0,.25)] md:p-10">
                {busy ? <ResumePageSkeleton /> : <div className="fade-in"><ResumeDoc r={resume} highlight /></div>}
              </div>
            </div>
          </div>

          <footer className="grid grid-cols-3 gap-2 border-t border-border bg-nav px-3 pt-3 pb-[calc(12px+var(--sab))] md:hidden">
            <CopyButton text={resumeToText(resume)} label="Copy" className="btn btn-outline !h-11" />
            <button type="button" className="btn btn-outline !h-11" onClick={downloadWord}><FileTypeIcon type="docx" size={18} />Word</button>
            <button type="button" className="btn btn-primary !h-11" onClick={print}><FileTypeIcon type="pdf" size={18} />PDF</button>
          </footer>
        </div>
      </div>
      <div id="print-resume">
        <table className="print-frame">
          <thead><tr><td className="print-space" /></tr></thead>
          <tbody><tr><td><ResumeDoc r={resume} /></td></tr></tbody>
          <tfoot><tr><td className="print-space" /></tr></tfoot>
        </table>
      </div>
    </>,
    document.body,
  )
}

function Hl({ text, terms, on }: { text: string; terms: string[]; on?: boolean }) {
  if (!on || !terms.length) return <>{text}</>
  const esc = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length)
  const parts = text.split(new RegExp(`(?<![\\w])(${esc.join('|')})(?![\\w])`, 'gi'))
  return <>{parts.map((p, i) => (i % 2 ? <mark key={i} style={{ background: '#dcebfb', color: 'inherit', borderRadius: 2, padding: '0 1px' }}>{p}</mark> : p))}</>
}

// Matches a clean single-column resume: Lato, bold caps section titles over a thin rule,
// "Title · Company" with the location right-aligned, dates in italics, round bullets.
const INK = '#1a1a1a'
const GREY = '#5f6368'
const S = {
  page: { fontFamily: 'Lato, Carlito, Calibri, Arial, sans-serif', color: INK, fontSize: '10.5pt', lineHeight: 1.42 } as const,
  name: { fontSize: '22pt', fontWeight: 700, lineHeight: 1.1, margin: 0, letterSpacing: '-0.01em' } as const,
  headline: { fontSize: '11pt', color: GREY, margin: '3pt 0 0' } as const,
  contact: { fontSize: '10pt', color: GREY, margin: '2pt 0 0' } as const,
  h2: { fontSize: '10.5pt', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', borderBottom: '1px solid #c8c8c8', padding: '0 0 2pt', margin: '11pt 0 5pt' } as const,
  row: { width: '100%', borderCollapse: 'collapse', margin: '6pt 0 0' } as const,
  ul: { margin: '2pt 0 0', paddingLeft: '18pt', listStyle: 'disc' } as const,
  li: { margin: '0 0 1.5pt', paddingLeft: '2pt' } as const,
}

function EntryView({ e, terms, on, first }: { e: Entry; terms: string[]; on?: boolean; first: boolean }) {
  return (
    <div style={{ breakInside: 'avoid-page' }}>
      <table style={{ ...S.row, marginTop: first ? 0 : '6pt' }} role="presentation">
        <tbody>
          <tr>
            <td style={{ padding: 0, verticalAlign: 'baseline' }}>
              <b style={{ fontWeight: 700 }}>{e.title}</b>
              {e.sub && <span style={{ color: GREY }}>{'  ·  '}{e.sub}</span>}
            </td>
            {(e.location || (!e.location && e.dates && !e.bullets.length)) && (
              <td style={{ padding: 0, textAlign: 'right', whiteSpace: 'nowrap', fontStyle: 'italic', color: GREY, verticalAlign: 'baseline', paddingLeft: '12pt' }}>
                {e.location || e.dates}
              </td>
            )}
          </tr>
        </tbody>
      </table>
      {e.dates && (e.location || e.bullets.length > 0) && <p style={{ margin: '1pt 0 0', fontStyle: 'italic', color: GREY }}>{e.dates}</p>}
      {e.bullets.length > 0 && (
        <ul style={S.ul}>
          {e.bullets.map((b, i) => <li key={i} style={S.li}><Hl text={b} terms={terms} on={on} /></li>)}
        </ul>
      )}
    </div>
  )
}

function BlockView({ b, terms, on }: { b: Block; terms: string[]; on?: boolean }) {
  return (
    <section>
      <h2 style={S.h2}>{b.title}</h2>
      {b.kind === 'paragraph' && <p style={{ margin: 0 }}><Hl text={b.text} terms={terms} on={on} /></p>}
      {b.kind === 'entries' && b.entries.map((e, i) => <EntryView key={i} e={e} terms={terms} on={on} first={i === 0} />)}
      {b.kind === 'rows' && b.rows.map((r, i) => (
        <p key={i} style={{ margin: '0 0 1.5pt' }}>
          {r.label && <b style={{ fontWeight: 700 }}>{r.label}{'  '}</b>}
          <Hl text={r.value} terms={terms} on={on} />
        </p>
      ))}
      {b.kind === 'list' && (
        <ul style={{ ...S.ul, marginTop: 0 }}>
          {b.items.map((it, i) => {
            const cut = it.indexOf(' — ')
            return (
              <li key={i} style={S.li}>
                {cut > 0 && cut < 90 ? <><b style={{ fontWeight: 700 }}>{it.slice(0, cut)}</b>{it.slice(cut)}</> : <Hl text={it} terms={terms} on={on} />}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function linkify(s: string) {
  return s.split(/(\s·\s)/).map((part, i) => {
    const m = part.match(/^(Portfolio|Website):\s*(\S+)$/i)
    return m ? <span key={i}><b style={{ color: '#1a5fd0', fontWeight: 700 }}>{m[1]}: {m[2]}</b></span> : <span key={i}>{part}</span>
  })
}

/** The resume page. Inline styles so it prints and opens in Word the same way. */
/** A resume page that hasn't arrived: name, contact line, then sections of bullets. Light bones on the white page. */
function ResumePageSkeleton() {
  const bar = (w: string, h = 9, mt = 0) => <Bone className="resume-bone" style={{ width: w, height: h, marginTop: mt, borderRadius: 3 }} />
  return (
    <div role="status" aria-busy="true" aria-label="Rewriting your resume">
      <div className="flex flex-col items-center gap-2">{bar('42%', 18)}{bar('64%', 9, 4)}</div>
      {[0, 1, 2].map((sec) => (
        <div key={sec} style={{ marginTop: 26 }}>
          {bar('22%', 11)}
          <div style={{ height: 1, background: '#e5e5e5', margin: '8px 0 12px' }} />
          {[0, 1].map((e) => (
            <div key={e} style={{ marginTop: e ? 16 : 0 }}>
              <div className="flex justify-between">{bar('38%', 10)}{bar('18%', 9)}</div>
              {bar('30%', 9, 6)}
              {['94%', '88%', '91%', sec === 1 ? '62%' : '76%'].slice(0, sec === 2 ? 2 : 4).map((w, i) => (
                <div key={i} className="flex items-center gap-2" style={{ marginTop: 9 }}>
                  <span className="resume-bone skeleton block size-1.5 shrink-0 rounded-full" />{bar(w, 8)}
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function ResumeDoc({ r, highlight }: { r: TailoredResume; highlight?: boolean }) {
  return (
    <article style={S.page}>
      <h1 style={S.name}>{r.name}</h1>
      {r.headline && <p style={S.headline}>{r.headline}</p>}
      {r.contact.map((c, i) => <p key={i} style={S.contact}>{linkify(c)}</p>)}
      {r.sections.map((b, i) => <BlockView key={i} b={b} terms={r.highlight} on={highlight} />)}
    </article>
  )
}
