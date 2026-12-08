import { ArrowRight, Lock, ShieldCheck, X } from '../components/icons'
import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MatchLoader, PARSE_STAGES, ParseLoader, STAGE_MS } from '../components/ParseLoader'
import { ProfileEditor } from '../components/ProfileEditor'
import { FileTypeIcon, Logo } from '../components/ui'
import { fileToText, parseResume, type Profile } from '../lib/parse'
import { useStore } from '../lib/store'

const SAMPLE = `Ananya Rao
Data Analyst · Bengaluru
ananya.rao@example.com

SUMMARY
Data analyst with 4 years of experience turning product and payments data into decisions.

EXPERIENCE
Data Analyst | Fintech Co. | Jan 2022 - Present
• Built Power BI dashboards for 40+ stakeholders; automated reporting with Python and SQL.
• Ran A/B testing for checkout flows; cohort analysis and funnel analysis in Mixpanel.
Business Analyst | Retail Analytics Ltd | Jul 2020 - Dec 2021
• Data modeling and ETL pipelines in Airflow; Excel and Tableau reporting.

SKILLS
SQL, Python, Pandas, Power BI, Tableau, Excel, Statistics, A/B testing, Airflow, Snowflake, Git

EDUCATION
B.Tech, Computer Science, VIT University, 2020`

const STEPS: [string, string][] = [
  ['Add your resume', 'PDF or plain text. It is read on your device and never uploaded.'],
  ['Check what we found', 'Skills, years of experience and past roles. Fix anything that is off.'],
  ['Get a ranked feed', 'Each role gets a fit score from skills, experience and role, plus the gaps.'],
]

export function Welcome() {
  const { setProfile, jobs, profile } = useStore()
  const nav = useNavigate()
  const [step, setStep] = useState<'drop' | 'reading' | 'review' | 'matching'>(profile ? 'review' : 'drop')
  const [draft, setDraft] = useState<Profile | null>(profile)
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)
  const [paste, setPaste] = useState(false)
  const [readingName, setReadingName] = useState<string>()
  const [pasted, setPasted] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const companies = new Set(jobs.map((j) => j.company)).size

  const read = async (getText: () => Promise<string>, name?: string) => {
    setError('')
    setReadingName(name)
    setStep('reading')
    const started = Date.now()
    try {
      const text = await getText()
      if (text.replace(/\s/g, '').length < 80) throw new Error('short')
      const parsed = parseResume(text, name)
      // Let every parsing stage show before the review step appears.
      const minMs = PARSE_STAGES.length * STAGE_MS + 250
      await new Promise((r) => setTimeout(r, Math.max(0, minMs - (Date.now() - started))))
      setDraft(parsed)
      setStep('review')
    } catch (e) {
      console.error('Resume read failed', e)
      setStep('drop')
      const err = e as Error
      const msg = String(err?.message || err || '')
      setError(
        msg === 'short'
          ? "We couldn't read text from that file. If it's a scanned PDF, paste your resume text instead."
          : err?.name === 'PasswordException'
            ? 'That PDF is password-protected. Save a copy without a password, or paste the text.'
            : /did not let the browser/.test(msg)
              ? msg
              : `We couldn't open that file (${(err?.name && err.name !== 'Error' ? err.name + ': ' : '') + msg.slice(0, 120) || 'unknown error'}). Try paste text instead.`,
      )
    }
  }

  const onFile = (f?: File | null) => {
    if (!f) return
    if (f.size > 10 * 1024 * 1024) return setError('That file is over 10 MB.')
    // Android pickers (Drive, Downloads) can hand over names without an extension, so trust the type too.
    const okType = /pdf|text\//i.test(f.type) || f.type === ''
    if (!/\.(pdf|txt|md)$/i.test(f.name) && !okType) return setError('Use a PDF or a .txt file. For Word files, save as PDF first.')
    read(() => fileToText(f), f.name)
  }

  const finish = () => {
    if (!draft) return
    setProfile({ ...draft, updatedAt: new Date().toISOString() })
    setStep('matching')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const goHome = useCallback(() => nav('/'), [nav])

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-[1120px] items-center gap-2.5 px-5 pt-[env(safe-area-inset-top)]" style={{ boxSizing: 'content-box' }}>
        <Logo size={28} />
        <span className="text-[16px] font-bold tracking-tight">Fitwise</span>
        {profile ? (
          <button type="button" onClick={() => nav(-1)} className="btn btn-ghost btn-sm ml-auto" aria-label="Close">
            <X className="size-5" />
          </button>
        ) : (
          <span className="ml-auto text-[13px] text-muted-foreground">Free, no sign-up</span>
        )}
      </header>

      <main className="mx-auto grid max-w-[1120px] items-start gap-x-20 gap-y-8 px-5 pt-3 pb-[calc(56px+env(safe-area-inset-bottom))] [grid-template-areas:'intro'_'card'_'steps'] lg:grid-cols-[minmax(0,1fr)_440px] lg:grid-rows-[auto_1fr] lg:pt-20 lg:[grid-template-areas:'intro_card'_'steps_card']">
        <div className={`[grid-area:intro] ${step === 'review' || step === 'matching' ? 'hidden lg:block' : ''}`}>
          <h1 className="max-w-[14ch] text-[34px] leading-[1.08] font-bold tracking-[-0.03em] text-balance sm:text-[46px] lg:text-[54px]">
            Find the jobs that fit your resume.
          </h1>
          <p className="mt-4 max-w-[46ch] text-[15.5px] leading-relaxed text-pretty text-soft lg:mt-5 lg:text-[17px]">
            Fitwise reads {jobs.length ? <span className="font-medium text-foreground tabular-nums">{jobs.length.toLocaleString('en-IN')} open roles</span> : 'open roles'} from {companies ? <span className="font-medium text-foreground tabular-nums">{companies} companies</span> : 'company careers pages'} and ranks them against your skills, experience and the role you want. Every score shows its reasons.
          </p>
        </div>

        <div className={`[grid-area:steps] max-w-[520px] ${step === 'review' || step === 'matching' ? 'hidden lg:block' : ''}`}>
          <ol className="border-t border-border">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="grid grid-cols-[32px_1fr] border-b border-border py-4">
                <span className="pt-[3px] font-mono text-[12px] text-muted-foreground tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <p className="text-[14.5px] font-semibold">{title}</p>
                  <p className="mt-0.5 text-[13.5px] leading-relaxed text-muted-foreground">{body}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-[13px] text-muted-foreground">Free to use. No account, no card, and you never pay to apply.</p>
        </div>

        <section className="card overflow-hidden [grid-area:card] lg:sticky lg:top-8">
          {(step === 'drop' || step === 'reading') && (
            <div className="p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-[18px] font-semibold tracking-tight">Start with your resume</h2>
                <span className="text-[12px] text-muted-foreground tabular-nums">1 of 2</span>
              </div>
              <p className="mt-1 text-[13.5px] text-muted-foreground">We pick out your skills, years and past roles. You check them next.</p>

              {step === 'reading' ? (
                <ParseLoader fileName={readingName === 'sample-resume.txt' ? 'Sample resume' : readingName} />
              ) : !paste ? (
                <div
                  onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]) }}
                  className={`mt-5 flex flex-col items-center rounded-lg border border-dashed px-6 py-9 text-center transition-colors duration-200 ${drag ? 'border-primary bg-primary-soft' : 'border-input bg-background/40'}`}
                >
                  <div className="flex items-end gap-1.5" aria-hidden="true">
                    <FileTypeIcon type="pdf" size={40} className="-rotate-6" />
                    <FileTypeIcon type="txt" size={40} className="rotate-6" />
                  </div>
                  <p className="mt-3 hidden text-[14px] font-medium md:block">Drag your resume here, or</p>
                  <button type="button" className="btn btn-primary mt-3 md:mt-2.5" onClick={() => input.current?.click()}>
                    Choose a file
                  </button>
                  <p className="mt-3 text-[12.5px] text-muted-foreground">PDF or .txt, up to 10 MB</p>
                  <input ref={input} type="file" accept=".pdf,.txt,.md,application/pdf,text/plain" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
                </div>
              ) : (
                <div className="mt-5">
                  <label htmlFor="paste" className="mb-1.5 block text-[13px] font-medium">Paste your resume text</label>
                  <textarea id="paste" rows={10} className="input font-mono text-[12.5px]" value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Copy everything from your resume and paste it here" />
                  <button type="button" className="btn btn-primary mt-3 w-full" disabled={pasted.trim().length < 80} onClick={() => read(async () => pasted)}>
                    Read my resume
                  </button>
                </div>
              )}

              {error && <p role="alert" className="mt-3 rounded-md border border-[var(--tag-red-border)] bg-[var(--tag-red-bg)] px-3 py-2 text-[13px] text-[var(--tag-red-text)]">{error}</p>}

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
                <button type="button" className="font-medium text-foreground underline-offset-4 hover:underline" onClick={() => { setPaste((p) => !p); setError('') }}>
                  {paste ? 'Upload a file instead' : 'Paste text instead'}
                </button>
                <span className="text-faint" aria-hidden="true">·</span>
                <button type="button" className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" onClick={() => read(async () => SAMPLE, 'sample-resume.txt')}>
                  Use a sample resume
                </button>
              </div>
              <p className="mt-5 flex items-center gap-1.5 border-t border-border pt-4 text-[12.5px] text-muted-foreground"><Lock className="size-3.5" />Read on your device. Your resume is never uploaded.</p>
            </div>
          )}

          {step === 'matching' && draft && (
            <div className="p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-[18px] font-semibold tracking-tight">Finding roles that fit you</h2>
                <span className="text-[12px] text-muted-foreground tabular-nums">Last step</span>
              </div>
              <p className="mt-1 text-[13.5px] text-muted-foreground">We read every open role, keep the ones in your field, and score each against your resume.</p>
              <MatchLoader profile={draft} onDone={goHome} />
            </div>
          )}
          {step === 'review' && draft && (
            <div className="p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-[18px] font-semibold tracking-tight">Check what we found</h2>
                <span className="text-[12px] text-muted-foreground tabular-nums">2 of 2</span>
              </div>
              <p className="mt-1 mb-5 flex items-center gap-1.5 text-[13.5px] text-muted-foreground">
                <ShieldCheck className="size-4 text-success" />
                {draft.fileName ? `From ${draft.fileName}. ` : ''}Fix anything we got wrong. You can change it later.
              </p>
              {draft.experience.length > 0 && (
                <div className="mb-5 rounded-lg border border-border bg-background/50 p-3">
                  <p className="mb-2 text-[12.5px] font-medium text-muted-foreground">Roles we found</p>
                  <ul className="space-y-1 text-[13.5px]">
                    {draft.experience.slice(0, 4).map((e, i) => (
                      <li key={i} className="flex justify-between gap-3">
                        <span className="truncate"><span className="font-semibold">{e.title}</span>{e.company ? <span className="text-muted-foreground"> · {e.company}</span> : null}</span>
                        {(e.from || e.to) && <span className="shrink-0 font-mono text-[12px] text-muted-foreground">{e.from}–{e.to}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <ProfileEditor value={draft} onChange={setDraft} />
              <div className="mt-6 flex gap-2">
                <button type="button" className="btn btn-outline" onClick={() => { setStep('drop'); setDraft(null) }}>Use another resume</button>
                <button type="button" className="btn btn-primary flex-1" onClick={finish} disabled={!draft.skills.length && !draft.targetRole}>
                  Show my matches <ArrowRight className="size-4" />
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
