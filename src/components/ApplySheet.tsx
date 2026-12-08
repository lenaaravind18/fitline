// Apply without leaving Fitwise: the company's real form on one side, everything needed to fill it on the other.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { coverLetter, detailsFrom, embedUrl, saveAnswer, useAnswers, type Answers } from '../lib/apply'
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
          <button type="button" className="btn btn-outline btn-sm" onClick={() => copyText(letter)}><Copy className="size-4" />Copy letter</button>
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
        <p className="mt-1 text-[13px] text-muted-foreground">Their form can't be shown inside Fitwise. It opens in a new tab; keep this window open, everything you need to fill it in is here.</p>
        <a href={job.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-4">Open the form <ExternalLink className="size-4" /></a>
      </div>
    </div>
  )

  return createPortal(
    <>
      <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 md:items-center md:p-5" onClick={onClose} role="presentation">
        <div role="dialog" aria-modal="true" aria-label={`Apply to ${job.company}`} onClick={(e) => e.stopPropagation()} className="sheet-in flex h-[100dvh] w-full flex-col overflow-hidden bg-background md:h-[94vh] md:max-w-[1240px] md:rounded-2xl md:border md:border-border">
          <header className="flex items-center gap-2 border-b border-border bg-nav px-3 pt-[env(safe-area-inset-top)] md:px-4">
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

          <footer className="flex items-center gap-3 border-t border-border bg-nav px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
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
