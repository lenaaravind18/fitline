// Apply without leaving nxtrole: the company's real form on one side, everything needed to fill it on the other.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { coverLetter, detailsFrom, embedUrl, saveAnswer, useAnswers, type Answers } from '../lib/apply'
import { QUICK_QUESTIONS, draftAnswer } from '../lib/answers'
import { htmlToText, type Job } from '../lib/jobs'
import type { Fit } from '../lib/match'
import type { Profile } from '../lib/parse'
import { useStore } from '../lib/store'
import { tailorResume } from '../lib/tailor'
import { ResumeSheet } from './ApplyKit'
import { CopyDescription } from './CopyDescription'
import { Check, ChevronRight, CircleCheck, Copy, ExternalLink, X } from './icons'
import { Bone } from './Skeletons'
import { CompanyLogo, FileTypeIcon } from './ui'

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true } catch {
    const t = document.createElement('textarea')
    t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'
    document.body.appendChild(t); t.select()
    const ok = document.execCommand('copy'); t.remove(); return ok
  }
}

function CopyIcon({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      disabled={!text}
      onClick={async () => { if (await copyText(text)) { setDone(true); setTimeout(() => setDone(false), 1400) } }}
      aria-label={`Copy ${label}`}
      title={done ? 'Copied' : `Copy ${label}`}
      className={`grid size-8 shrink-0 place-items-center rounded-md transition-colors disabled:opacity-30 ${done ? 'bg-[var(--tag-green-bg)] text-[var(--tag-green-text)]' : 'text-muted-foreground hover:bg-overlay/6 hover:text-foreground'}`}
    >
      {done ? <Check className="size-4" /> : <Copy className="size-4" />}
    </button>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex items-center gap-2 py-1.5">
      <div className="min-w-0 flex-1">
        <p className="text-[11.5px] text-muted-foreground">{label}</p>
        <p className={`truncate text-[13.5px] ${value ? 'font-medium' : 'text-muted-foreground italic'}`}>{value || 'Not in your resume'}</p>
      </div>
      <CopyIcon text={value} label={label.toLowerCase()} />
    </li>
  )
}

const ANSWER_FIELDS: [keyof Answers, string, string][] = [
  ['noticePeriod', 'Notice period', 'e.g. 30 days'],
  ['currentSalary', 'Current salary', 'e.g. ₹18 LPA'],
  ['expectedSalary', 'Expected salary', 'e.g. ₹26 LPA'],
  ['workAuth', 'Work authorisation', 'e.g. Indian citizen, no sponsorship needed'],
  ['relocate', 'Open to relocating?', 'e.g. Yes, to Bengaluru or Hyderabad'],
]

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="border-b border-border px-4 py-4 last:border-b-0">
      <h3 className="text-[14px] font-semibold">{title}</h3>
      {hint && <p className="mt-0.5 text-[12px] text-muted-foreground">{hint}</p>}
      <div className="mt-2">{children}</div>
    </section>
  )
}

/** Paste a question from the form (or tap a common one) and get a drafted answer to edit and copy. */
function AskQuestion({ job, fit, profile, answers }: { job: Job; fit: Fit; profile: Profile; answers: Answers }) {
  const [q, setQ] = useState('')
  const [draft, setDraft] = useState('')
  const ask = (question: string) => {
    setQ(question)
    setDraft(question.trim() ? draftAnswer(question, { profile, job, fit, answers }) : '')
  }
  const words = draft.split(/\s+/).filter(Boolean).length
  return (
    <Section title="Answer a question" hint="Paste a question from their form. We draft an answer from your resume and this job. Fill in the [brackets] with your real details.">
      <textarea className="input text-[13px]" rows={2} value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. In 100 words or less, describe a design decision where you had to align stakeholders" aria-label="Question from the form" />
      <button type="button" className="btn btn-primary mt-2 !h-10 w-full" disabled={!q.trim()} onClick={() => ask(q)}>Draft an answer</button>
      <div className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4">
        {QUICK_QUESTIONS.map((x) => (
          <button key={x} type="button" onClick={() => ask(x)} className="shrink-0 rounded-full bg-muted px-3 py-1.5 text-[12px] font-medium text-soft hover:bg-muted-hover">{x.replace(/\?$/, '').replace(/^(Describe a time you|What is a|What are your|When are you|Are you)\s*/i, '').replace(/\. What was the outcome$/, '')}</button>
        ))}
      </div>
      {draft && (
        <div className="fade-in mt-3">
          <textarea className="input text-[13px] leading-relaxed" rows={7} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Drafted answer" />
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-[11.5px] text-muted-foreground">{words} words{/\[/.test(draft) ? ' · fill in the [brackets]' : ''}</span>
            <span className="flex items-center gap-1"><span className="text-[12px] text-muted-foreground">Copy</span><CopyIcon text={draft} label="answer" /></span>
          </div>
        </div>
      )}
    </Section>
  )
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const letterName = (profile: Profile, job: Job) => `${profile.name || 'Cover letter'} - Cover letter - ${job.company}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').slice(0, 90)
/** The letter as a simple page: your name on top, the date, then the letter. Same markup for Word and PDF. */
function letterHtml(letter: string, profile: Profile) {
  const d = detailsFrom(profile)
  const contact = [d.email, d.phone, d.location].filter(Boolean).map(esc).join(' &nbsp;·&nbsp; ')
  const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
  const paras = letter.split(/\n\s*\n/).map((p) => `<p style="margin:0 0 12pt;line-height:1.5">${esc(p).replace(/\n/g, '<br>')}</p>`).join('')
  return `<article style="font-family:Lato,Calibri,Arial,sans-serif;font-size:11pt;color:#1a1a1a;max-width:170mm">
<p style="margin:0;font-size:20pt;font-weight:700;letter-spacing:-.3pt">${esc(profile.name || '')}</p>
<p style="margin:2pt 0 0;color:#555;font-size:10pt">${contact}</p>
<hr style="border:0;border-top:1px solid #ddd;margin:14pt 0">
<p style="margin:0 0 16pt;color:#555">${date}</p>${paras}</article>`
}
function downloadLetterWord(letter: string, profile: Profile, job: Job) {
  const name = letterName(profile, job)
  const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(name)}</title><style>@page Section1{size:595.3pt 841.9pt;margin:56pt 60pt} div.Section1{page:Section1}</style></head><body><div class="Section1">${letterHtml(letter, profile)}</div></body></html>`
  const url = URL.createObjectURL(new Blob(['﻿', doc], { type: 'application/msword' }))
  const a = document.createElement('a')
  a.href = url; a.download = `${name}.doc`; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
/** Prints just the letter (the print styles show only #print-resume); "Save as PDF" in the print dialog. */
function printLetter(letter: string, profile: Profile, job: Job) {
  const box = document.createElement('div')
  box.id = 'print-resume'
  box.innerHTML = `<div style="padding-top:18mm">${letterHtml(letter, profile)}</div>`
  document.body.appendChild(box)
  const prev = document.title
  document.title = letterName(profile, job) // browsers use the title as the PDF file name
  window.print()
  setTimeout(() => { document.title = prev; box.remove() }, 500)
}

function Kit({ job, fit, profile, onResume }: { job: Job; fit: Fit; profile: Profile; onResume: () => void }) {
  const d = useMemo(() => detailsFrom(profile), [profile])
  const answers = useAnswers()
  const [letter, setLetter] = useState(() => coverLetter(profile, job, fit))
  return (
    <div>
      <Section title="Resume for this job" hint="Your resume with the points this post cares about first.">
        <button type="button" onClick={onResume} className="press flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-card-hover">
          <span className="relative h-9 w-11 shrink-0" aria-hidden="true">
            <FileTypeIcon type="pdf" size={32} className="absolute top-0 left-0" />
            <FileTypeIcon type="docx" size={24} className="absolute right-0 bottom-0 drop-shadow-sm" />
          </span>
          <span className="min-w-0 flex-1 text-[13px]"><span className="block font-semibold">Save as PDF to upload</span><span className="block text-muted-foreground">Or download a Word copy</span></span>
          <ChevronRight className="size-5 text-muted-foreground" />
        </button>
      </Section>
      <Section title="Your details" hint="From your resume. Tap the copy icon, then paste into the form.">
        <ul className="divide-y divide-border">
          <Field label="First name" value={d.firstName} />
          <Field label="Last name" value={d.lastName} />
          <Field label="Email" value={d.email} />
          <Field label="Phone" value={d.phone} />
          <Field label="Location" value={d.location} />
          <Field label="LinkedIn" value={d.linkedin} />
          <Field label="Portfolio or website" value={d.portfolio} />
          <Field label="Current title" value={d.currentTitle} />
          <Field label="Current company" value={d.currentCompany} />
          <Field label="Years of experience" value={d.years} />
          <Field label="Education" value={d.college} />
        </ul>
      </Section>
      <AskQuestion job={job} fit={fit} profile={profile} answers={answers} />
      <Section title="Common questions" hint="Type these once. They're saved on this device for every application.">
        <div className="space-y-2.5">
          {ANSWER_FIELDS.map(([k, label, ph]) => (
            <label key={k} className="block">
              <span className="text-[12px] text-muted-foreground">{label}</span>
              <div className="mt-0.5 flex items-center gap-1">
                <input className="input !h-9 text-[13.5px]" value={answers[k]} placeholder={ph} onChange={(e) => saveAnswer(k, e.target.value)} />
                <CopyIcon text={answers[k]} label={label.toLowerCase()} />
              </div>
            </label>
          ))}
        </div>
      </Section>
      <Section title="Cover letter" hint="Written from your resume and this post. Edit freely.">
        <textarea className="input text-[13px] leading-relaxed" rows={12} value={letter} onChange={(e) => setLetter(e.target.value)} aria-label="Cover letter" />
        <div className="mt-2 flex justify-between gap-2">
          <span className="text-[11.5px] text-muted-foreground">{letter.split(/\s+/).filter(Boolean).length} words</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => copyText(letter)}><Copy className="size-4" />Copy</button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-outline !h-10" onClick={() => downloadLetterWord(letter, profile, job)}><FileTypeIcon type="docx" size={18} />Word</button>
          <button type="button" className="btn btn-primary !h-10" onClick={() => printLetter(letter, profile, job)}><FileTypeIcon type="pdf" size={18} />Save as PDF</button>
        </div>
      </Section>
    </div>
  )
}

/** The company's form, framed. Shimmers until it has loaded. */
function FormFrame({ src, title }: { src: string; title: string }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <div className="relative h-full bg-white">
      {!loaded && (
        <div className="absolute inset-0 space-y-5 p-6" role="status" aria-busy="true">
          <span className="sr-only">Loading the application form</span>
          <div className="resume-bone space-y-2"><Bone className="h-6 w-2/3" /><Bone className="h-3.5 w-1/3" /></div>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="resume-bone space-y-1.5"><Bone className="h-3 w-28" /><Bone className="h-10 w-full rounded-md" /></div>
          ))}
          <div className="resume-bone"><Bone className="h-24 w-full rounded-md" /></div>
        </div>
      )}
      <iframe src={src} title={title} onLoad={() => setLoaded(true)} className={`h-full w-full border-0 transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`} allow="clipboard-write" />
    </div>
  )
}

export function ApplySheet({ job, fit, html, descHtml, onClose }: { job: Job; fit: Fit; html?: string; descHtml?: string; onClose: () => void }) {
  const { profile, tracked, track } = useStore()
  const src = embedUrl(job)
  const [tab, setTab] = useState<'form' | 'kit'>(src ? 'form' : 'kit')
  const [resumeOpen, setResumeOpen] = useState(false)
  const [done, setDone] = useState(false)
  const applied = tracked[job.id] && tracked[job.id].stage !== 'Saved'
  const resume = useMemo(() => (profile ? tailorResume(profile, job, fit, html ? htmlToText(html) : job.excerpt) : undefined), [profile, job, fit, html])

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !resumeOpen && onClose()
    document.addEventListener('keydown', esc)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = prev }
  }, [onClose, resumeOpen])

  if (!profile) return null
  const submitted = () => { track(job, 'Applied', fit.overall); setDone(true) }

  const outside = (
    <div className="grid h-full place-items-center p-6 text-center">
      <div className="max-w-[360px]">
        <CompanyLogo name={job.company} domain={job.domain} size={48} />
        <p className="mt-3 text-[15px] font-semibold">{job.company} takes applications on its own site</p>
        <p className="mt-1 text-[13px] text-muted-foreground">Their form can't be shown inside nxtrole. It opens in a new tab; keep this window open, everything you need to fill it in is here.</p>
        <a href={job.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-4">Open the form <ExternalLink className="size-4" /></a>
      </div>
    </div>
  )

  return createPortal(
    <>
      <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 md:items-center md:p-5" onClick={onClose} role="presentation">
        <div role="dialog" aria-modal="true" aria-label={`Apply to ${job.company}`} onClick={(e) => e.stopPropagation()} className="sheet-in flex h-[100dvh] w-full flex-col overflow-hidden bg-background md:h-[94vh] md:max-w-[1240px] md:rounded-2xl md:border md:border-border">
          <header className="flex items-center gap-2 border-b border-border bg-nav px-3 pt-[var(--sat)] md:px-4">
            <div className="flex h-14 min-w-0 flex-1 items-center gap-2.5">
              <button type="button" onClick={onClose} className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Close"><X className="size-5" /></button>
              <CompanyLogo name={job.company} domain={job.domain} size={32} />
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-semibold">Apply to {job.company}</p>
                <p className="truncate text-[12px] text-muted-foreground">{job.title}</p>
              </div>
            </div>
            {descHtml && <CopyDescription job={job} html={descHtml} label="Copy job description" />}
            <a href={job.url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm hidden md:inline-flex">Open on their site <ExternalLink className="size-4" /></a>
          </header>

          {/* Phone: one side at a time */}
          <div className="border-b border-border bg-nav px-3 py-2 md:hidden"><div className="m-seg" role="tablist">
            {(['form', 'kit'] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
                {t === 'form' ? 'Application form' : 'Your details'}
              </button>
            ))}
          </div></div>

          <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1fr)_380px]">
            <div className={`min-h-0 ${tab === 'form' ? 'block' : 'hidden'} md:block`}>
              {src ? <FormFrame src={src} title={`${job.company} application form`} /> : outside}
            </div>
            <aside className={`scroll-thin min-h-0 overflow-y-auto border-border bg-card md:block md:border-l ${tab === 'kit' ? 'block' : 'hidden'}`} aria-label="Your details for this form">
              <Kit job={job} fit={fit} profile={profile} onResume={() => setResumeOpen(true)} />
            </aside>
          </div>

          <footer className="flex items-center gap-3 border-t border-border bg-nav px-4 pt-3 pb-[calc(12px+var(--sab))]">
            {done || applied ? (
              <p className="flex flex-1 items-center gap-2 text-[13.5px] font-medium text-[var(--tag-green-text)]"><CircleCheck className="size-5" />Moved to Applied in My jobs. We'll remind you to follow up in a week.</p>
            ) : (
              <p className="hidden flex-1 text-[12.5px] text-muted-foreground sm:block">After you press submit on their form, mark it here so My jobs stays up to date.</p>
            )}
            {done || applied ? (
              <button type="button" className="btn btn-primary ml-auto" onClick={onClose}>Done</button>
            ) : (
              <button type="button" className="btn btn-primary ml-auto w-full sm:w-auto" onClick={submitted}><Check className="size-4" />I've submitted it</button>
            )}
          </footer>
        </div>
      </div>
      {resumeOpen && resume && <ResumeSheet resume={resume} job={job} onClose={() => setResumeOpen(false)} />}
    </>,
    document.body,
  )
}
