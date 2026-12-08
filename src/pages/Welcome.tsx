import { ArrowRight, CheckBold, CloudUpload, Lock, ShieldCheck, Sparkles, TriangleAlert, X } from '../components/icons'
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { MatchLoader, PARSE_STAGES, ParseLoader, STAGE_MS } from '../components/ParseLoader'
import { ProfileEditor } from '../components/ProfileEditor'
import { Brand, CompanyLogo, FileTypeIcon, FitRing } from '../components/ui'
import { KaisOrb } from '../components/Orb'
import { BOARDS } from '../lib/jobs'
import { fileToText, parseResume, type Profile } from '../lib/parse'
import { useStore } from '../lib/store'
import { useIsPhone } from '../lib/useMedia'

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

const HEADLINE = 'Find the jobs that fit your resume.'

// One logo per company for the "Roles from" strip.
const LOGOS = BOARDS.filter((b, i, a) => b.domain && a.findIndex((x) => x.company === b.company) === i).slice(0, 18)

type Step = 'drop' | 'reading' | 'review' | 'matching'

export function Welcome() {
  const { setProfile, jobs, profile } = useStore()
  const nav = useNavigate()
  const [step, setStep] = useState<Step>(profile ? 'review' : 'drop')
  const phone = useIsPhone()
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
      window.scrollTo({ top: 0 })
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

  const header = (
    <header className={`flex h-16 items-center gap-2.5 px-5 pt-[var(--sat)] ${phone ? 'sticky top-0 z-30 bg-card/85 backdrop-blur-xl' : 'mx-auto w-full max-w-[1180px] box-border'}`} style={phone ? { boxSizing: 'content-box' } : undefined}>
      <Brand size={28} />
      {profile ? (
        <button type="button" onClick={() => nav(-1)} className="ml-auto grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Close">
          <X className="size-5" />
        </button>
      ) : null}
    </header>
  )

  // After the resume is read: one focused column with a progress bar on top.
  if (step === 'review' || step === 'matching') {
    return (
      // Phones: a plain full-screen page like native setup flows (no card, slim progress bar). Larger screens: a card.
      // Larger screens, check step: one screen tall; only the fields panel scrolls.
      <div className={`min-h-dvh pb-[calc(48px+var(--sab))] ${phone ? 'bg-card' : 'start-bg'} ${!phone && step === 'review' ? 'lg:flex lg:h-dvh lg:flex-col lg:pb-6' : ''}`}>
        {header}
        <main className={`mx-auto w-full px-5 ${phone ? 'max-w-[620px]' : step === 'review' ? 'max-w-[1080px] pt-6 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col' : 'max-w-[1080px] pt-6'}`}>
          {phone ? <Progress at={step === 'review' ? 1 : 2} /> : <div className="mx-auto w-full max-w-[620px]"><Stepper at={step === 'review' ? 1 : 2} /></div>}
          {!phone && step === 'review' && draft ? (
            // Larger screens: what we found and the actions on the left, the fields to fix on the right.
            <div className="fade-in mt-6 grid items-start gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-[340px_minmax(0,1fr)]">
              <aside className="card !rounded-[24px] p-6">
                <h1 className="text-[24px] leading-tight font-bold tracking-[-0.025em]">Check what we found</h1>
                <p className="mt-2 flex items-start gap-1.5 text-[14px] text-muted-foreground">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
                  <span>{draft.fileName ? `From ${draft.fileName === 'sample-resume.txt' ? 'the sample resume' : draft.fileName}. ` : ''}Fix anything we got wrong.</span>
                </p>
                {draft.experience.length > 0 && (
                  <div className="mt-5 rounded-2xl bg-muted/60 p-4">
                    <p className="mb-2 text-[12px] font-semibold tracking-[.06em] text-muted-foreground uppercase">Roles we found</p>
                    <ul className="space-y-2 text-[13.5px]">
                      {draft.experience.slice(0, 4).map((e, i) => (
                        <li key={i} className="min-w-0">
                          <p className="truncate font-semibold">{e.title}</p>
                          <p className="flex justify-between gap-2 text-[12.5px] text-muted-foreground"><span className="truncate">{e.company}</span>{(e.from || e.to) && <span className="shrink-0 font-mono">{e.from}–{e.to}</span>}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <button type="button" className="btn btn-primary mt-6 !h-12 w-full" onClick={finish} disabled={!draft.skills.length && !draft.targetRole}>
                  Show my matches <ArrowRight className="size-4" />
                </button>
                <button type="button" className="btn btn-outline mt-2 !h-11 w-full" onClick={() => { setStep('drop'); setDraft(null) }}>Use another resume</button>
              </aside>
              <section className="card !rounded-[24px] p-7 lg:h-full lg:overflow-y-auto lg:overscroll-contain">
                <ProfileEditor value={draft} onChange={setDraft} />
              </section>
            </div>
          ) : (
          // Matching on larger screens: progress on the left, the best roles found so far on the right.
          <div className={phone ? '' : 'mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]'}>
          <section className={phone ? 'fade-in mt-5' : 'card fade-in overflow-hidden !rounded-[24px]'}>
            {step === 'review' && draft && (
              <div className={phone ? '' : 'p-7'}>
                <h1 className={`font-bold tracking-[-0.025em] ${phone ? 'text-[28px] leading-tight' : 'text-[22px]'}`}>Check what we found</h1>
                <p className="mt-1.5 mb-5 flex items-start gap-1.5 text-[14px] text-muted-foreground">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
                  <span>
                    {draft.fileName ? `From ${draft.fileName === 'sample-resume.txt' ? 'the sample resume' : draft.fileName}. ` : ''}Fix anything we got wrong.{' '}
                    {phone && <button type="button" className="font-semibold text-primary" onClick={() => { setStep('drop'); setDraft(null) }}>Use another resume</button>}
                  </span>
                </p>
                {draft.experience.length > 0 && (
                  <div className={phone ? 'mb-6' : 'mb-5 rounded-2xl bg-muted/60 p-4'}>
                    <p className="mb-2 text-[12px] font-semibold tracking-[.06em] text-muted-foreground uppercase">Roles we found</p>
                    <ul className={phone ? 'divide-y divide-border border-y border-border text-[15px]' : 'space-y-1.5 text-[13.5px]'}>
                      {draft.experience.slice(0, 4).map((e, i) => (
                        <li key={i} className={`flex justify-between gap-3 ${phone ? 'py-3' : ''}`}>
                          <span className="truncate"><span className="font-semibold">{e.title}</span>{e.company ? <span className="text-muted-foreground"> · {e.company}</span> : null}</span>
                          {(e.from || e.to) && <span className="shrink-0 font-mono text-[12px] text-muted-foreground">{e.from}–{e.to}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <ProfileEditor value={draft} onChange={setDraft} />
              </div>
            )}
            {step === 'matching' && draft && (
              <div className={phone ? 'pt-2' : 'p-7'}>
                <div className="flex items-center gap-4">
                  <KaisOrb size={56} busy />
                  <div className="min-w-0">
                    <h1 className="text-[22px] font-bold tracking-[-0.02em]">Finding roles that fit you</h1>
                    <p className="mt-1 text-[13.5px] text-muted-foreground">We read every open role, keep the ones in your field, and score each against your resume.</p>
                  </div>
                </div>
                <MatchLoader profile={draft} onDone={goHome} />
              </div>
            )}
          </section>
          {!phone && step === 'matching' && <LiveMatches />}
          </div>
          )}
          {phone && step === 'review' && draft && (
            // Sticky on phones so the main action is always under the thumb.
            <div className={phone ? 'sticky bottom-0 z-10 -mx-5 mt-6 border-t border-border bg-card/90 px-5 pt-3 pb-[calc(12px+var(--sab))] backdrop-blur-xl' : 'mt-4 flex gap-2'}>
              {!phone && <button type="button" className="btn btn-outline !h-12" onClick={() => { setStep('drop'); setDraft(null) }}>Use another resume</button>}
              <button type="button" className={`btn btn-primary !h-12 ${phone ? "w-full !rounded-xl !text-[16px]" : "flex-1"}`} onClick={finish} disabled={!draft.skills.length && !draft.targetRole}>
                Show my matches <ArrowRight className="size-4" />
              </button>
            </div>
          )}
        </main>
      </div>
    )
  }

  // Start page: in the app's own theme. Left: what it does and the upload area. Right (wide screens): what you'll get.
  const busy = step === 'reading'
  return (
    <div className="start-bg min-h-dvh overflow-x-clip pb-[calc(40px+var(--sab))]">
      {header}

      <main className="mx-auto max-w-[1180px] px-5 sm:px-6">
        <section className="grid items-center gap-10 pt-6 sm:pt-10 lg:min-h-[calc(100dvh-9rem)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14 lg:pt-4">
          <div>
            <p className="arc-word inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-[12.5px] font-semibold text-primary" style={{ ['--i' as string]: 0 }}>
              <Sparkles className="size-3.5" />Free resume-to-job matching
            </p>
            <h1 className="mt-4 text-[36px] leading-[1.05] font-bold tracking-[-0.04em] text-balance sm:text-[52px]">
              {HEADLINE.split(' ').map((w, i) => (
                <span key={i} className={`arc-word inline-block ${w === 'fit' ? 'text-primary' : ''}`} style={{ ['--i' as string]: i + 1 }}>{w}&nbsp;</span>
              ))}
            </h1>
            <p className="arc-word mt-4 max-w-[48ch] text-[16px] leading-relaxed text-pretty text-muted-foreground sm:text-[17px]" style={{ ['--i' as string]: 8 }}>
              nxtrole ranks {jobs.length ? <b className="font-semibold text-foreground tabular-nums">{jobs.length.toLocaleString('en-IN')} open roles</b> : 'open roles'} from {companies ? <b className="font-semibold text-foreground tabular-nums">{companies} companies</b> : 'company careers pages'} against your skills, experience and the role you want.
            </p>

            {/* The upload area. Reading and pasting take its place in the same card. */}
            <div className="arc-word mt-8 max-w-[520px]" style={{ ['--i' as string]: 10 }}>
              <div
                onDragOver={(e) => { if (step === 'drop' && !paste) { e.preventDefault(); setDrag(true) } }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false) }}
                onDrop={(e) => { e.preventDefault(); setDrag(false); if (step === 'drop' && !paste) onFile(e.dataTransfer.files[0]) }}
                className={`rounded-[24px] border bg-card p-4 shadow-[0_24px_60px_-24px_rgb(0_0_0/.35)] transition-colors sm:p-5 ${drag ? 'border-primary bg-primary-soft/40' : 'border-border'}`}
              >
                {busy ? (
                  <>
                    <FileRow name={readingName === 'sample-resume.txt' ? 'Sample resume' : readingName || 'Pasted text'} />
                    <ParseLoader fileName={readingName === 'sample-resume.txt' ? 'Sample resume' : readingName} />
                  </>
                ) : paste ? (
                  <>
                    <div className="flex items-center justify-between">
                      <label htmlFor="paste" className="text-[15px] font-semibold">Paste your resume text</label>
                      <button type="button" onClick={() => setPaste(false)} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Back to upload"><X className="size-4" /></button>
                    </div>
                    <textarea id="paste" rows={9} className="input mt-3 !rounded-2xl font-mono text-[12.5px]" value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Copy everything from your resume and paste it here" />
                    <button type="button" className="btn btn-primary mt-3 !h-12 w-full !rounded-xl" disabled={pasted.trim().length < 80} onClick={() => read(async () => pasted)}>
                      Read my resume <ArrowRight className="size-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => input.current?.click()}
                      className={`group flex w-full flex-col items-center rounded-[18px] border-[1.5px] border-dashed px-5 py-8 text-center transition-colors sm:py-10 ${drag ? 'border-primary' : 'border-line-strong hover:border-primary/70 hover:bg-muted/40'}`}
                    >
                      <span className="flex items-center -space-x-2" aria-hidden="true">
                        <span className="-rotate-6 rounded-lg bg-card p-1 shadow-[0_4px_12px_rgb(0_0_0/.18)]"><FileTypeIcon type="pdf" size={34} /></span>
                        <span className="z-10 grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-[0_8px_20px_-6px_var(--primary)] transition-transform group-hover:-translate-y-0.5"><CloudUpload className="size-6" /></span>
                        <span className="rotate-6 rounded-lg bg-card p-1 shadow-[0_4px_12px_rgb(0_0_0/.18)]"><FileTypeIcon type="txt" size={34} /></span>
                      </span>
                      <span className="mt-5 text-[17px] font-semibold">{drag ? 'Drop your resume' : <>Drop your resume here or <span className="text-primary underline-offset-4 group-hover:underline">choose a file</span></>}</span>
                      <span className="mt-1.5 text-[13px] text-muted-foreground">PDF or .txt, up to 10 MB</span>
                    </button>
                    <input ref={input} type="file" accept=".pdf,.txt,.md,application/pdf,text/plain" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button type="button" className="btn btn-outline !h-11 !rounded-xl" onClick={() => { setPaste(true); setError('') }}>Paste text</button>
                      <button type="button" className="btn btn-outline !h-11 !rounded-xl" onClick={() => read(async () => SAMPLE, 'sample-resume.txt')}>Try a sample</button>
                    </div>
                  </>
                )}

                {error && (
                  <div role="alert" className="fade-in mt-4 flex gap-3 rounded-2xl bg-[var(--tag-red-bg)] p-3.5 text-left">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-danger/15 text-danger"><TriangleAlert className="size-[18px]" /></span>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-danger">Couldn't read that resume</p>
                      <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{error}</p>
                    </div>
                  </div>
                )}
              </div>

              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-muted-foreground">
                <li className="flex items-center gap-1.5"><Lock className="size-3.5" />Read on your device, never uploaded</li>
                <li className="flex items-center gap-1.5"><CheckBold className="size-3.5 text-success" />No card, never pay to apply</li>
              </ul>
            </div>
          </div>

          <MatchesPreview />
        </section>

        {/* Where the roles come from */}
        <div className="mt-16 border-t border-border pt-8 text-center">
          <p className="text-[13px] text-muted-foreground">Live roles from company careers pages, including</p>
          <div className="arc-marquee mt-4" aria-label={LOGOS.map((b) => b.company).join(', ')}>
            <div className="arc-track" aria-hidden="true">
              {[...LOGOS, ...LOGOS].map((b, i) => (
                <span key={i} className="flex shrink-0 items-center gap-2 pr-9 text-[15px] font-semibold text-soft">
                  <CompanyLogo name={b.company} domain={b.domain} size={26} />{b.company}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* How it works */}
        <ol className="mt-10 grid gap-3 sm:grid-cols-3">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="card flex gap-4 !rounded-[20px] p-4 sm:block sm:p-5">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft font-mono text-[13px] font-semibold text-primary">{i + 1}</span>
              <div>
                <p className="text-[15px] font-semibold sm:mt-3">{title}</p>
                <p className="mt-0.5 text-[13.5px] leading-relaxed text-muted-foreground sm:mt-1">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </main>
    </div>
  )
}

/** Wide screens: a still of what the feed looks like, so the page shows the result, not just the promise. */
function MatchesPreview() {
  const rows: [string, string, string, string, number][] = [
    ['Product Designer', 'Stripe', 'stripe.com', 'Bengaluru · Hybrid', 92],
    ['UX Designer', 'Razorpay', 'razorpay.com', 'Bengaluru', 86],
    ['Senior Product Designer', 'Atlassian', 'atlassian.com', 'Remote', 81],
  ]
  return (
    <div className="arc-word relative hidden lg:block" style={{ ['--i' as string]: 12 }} aria-hidden="true">
      <div className="absolute -inset-8 -z-10 rounded-[40px] bg-[radial-gradient(60%_60%_at_60%_40%,color-mix(in_srgb,var(--primary)_22%,transparent),transparent_70%)]" />
      <div className="rounded-[24px] border border-border bg-card p-5 shadow-[0_30px_80px_-30px_rgb(0_0_0/.45)]">
        <div className="flex items-center justify-between">
          <p className="text-[15px] font-semibold">Your top matches</p>
          <span className="rounded-full bg-muted px-2.5 py-1 text-[12px] font-medium text-muted-foreground">Ranked by fit</span>
        </div>
        <ul className="mt-4 space-y-2.5">
          {rows.map(([title, company, domain, where, fit], i) => (
            <li key={title} className={`flex items-center gap-3 rounded-2xl p-3 ${i === 0 ? 'bg-primary-soft/50 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--primary)_30%,transparent)]' : 'bg-muted/50'}`}>
              <CompanyLogo name={company} domain={domain} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-semibold">{title}</p>
                <p className="truncate text-[12.5px] text-muted-foreground">{company} · {where}</p>
              </div>
              <FitRing value={fit} size={44} stroke={4.5} />
            </li>
          ))}
        </ul>
        <div className="mt-4 rounded-2xl bg-muted/50 p-3.5">
          <p className="text-[12.5px] font-semibold text-muted-foreground"><b className="text-foreground">3 of 4 skills</b> match for Product Designer at Stripe</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {['Figma', 'User research', 'Prototyping'].map((s) => <span key={s} className="inline-flex items-center gap-1 rounded-full bg-[var(--tag-green-bg)] px-2.5 py-1 text-[12px] font-semibold text-[var(--tag-green-text)]"><CheckBold className="size-3" />{s}</span>)}
            <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[12px] font-semibold text-primary">+ Webflow, learn next</span>
          </div>
        </div>
      </div>
    </div>
  )
}

/** While matching: the best roles ranked so far, filling in live as company boards answer. */
function LiveMatches() {
  const { ranked, profile } = useStore()
  const top = ranked.filter((r) => r.fit.overall >= (profile?.minFit ?? 60)).slice(0, 5)
  return (
    <aside className="card fade-in hidden !rounded-[24px] p-5 lg:block" aria-live="polite">
      <div className="flex items-center justify-between">
        <p className="text-[15px] font-semibold">Your top matches so far</p>
        <span className="flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[12px] font-semibold text-primary">
          <span className="size-1.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none" />Live
        </span>
      </div>
      <ul className="mt-4 space-y-2">
        {top.map((r, i) => (
          <li key={r.job.id} className={`fade-in flex items-center gap-3 rounded-2xl p-2.5 ${i === 0 ? 'bg-primary-soft/50' : 'bg-muted/50'}`}>
            <CompanyLogo name={r.job.company} domain={r.job.domain} size={38} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">{r.job.title}</p>
              <p className="truncate text-[12.5px] text-muted-foreground">{r.job.company}{r.job.location ? ` · ${r.job.location}` : ''}</p>
            </div>
            <FitRing value={r.fit.overall} size={40} stroke={4} />
          </li>
        ))}
        {Array.from({ length: Math.max(0, 5 - top.length) }, (_, i) => (
          <li key={`s${i}`} className="flex items-center gap-3 rounded-2xl bg-muted/40 p-2.5" aria-hidden="true">
            <span className="skeleton size-[38px] rounded-xl" />
            <span className="flex-1 space-y-2"><span className="skeleton block h-2.5 w-3/4 rounded-full" /><span className="skeleton block h-2 w-1/2 rounded-full" /></span>
            <span className="skeleton size-10 rounded-full" />
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[12.5px] text-muted-foreground">{ranked.length ? `${ranked.length.toLocaleString('en-IN')} roles scored so far. Your full list opens when we're done.` : 'Scores appear here as company careers pages answer.'}</p>
    </aside>
  )
}

/** Uploaded-file row shown while the resume is read, like an upload manager. */
function FileRow({ name }: { name: string }) {
  const pdf = /\.pdf$/i.test(name)
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-muted/60 p-3">
      <FileTypeIcon type={pdf ? 'pdf' : 'txt'} size={32} />
      <div className="min-w-0 flex-1 text-left">
        <p className="truncate text-[13.5px] font-semibold">{name}</p>
        <p className="text-[12px] text-muted-foreground">Uploaded to this device only</p>
      </div>
      <span className="grid size-7 place-items-center rounded-full bg-success text-white"><CheckBold className="size-4" /></span>
    </div>
  )
}

/** Upload → Check → Matches. */
/** Phones: three slim segments, like native setup flows. */
function Progress({ at }: { at: number }) {
  return (
    <div className="flex gap-1.5 pt-1" role="progressbar" aria-label="Setup progress" aria-valuemin={1} aria-valuemax={3} aria-valuenow={at + 1} aria-valuetext={`Step ${at + 1} of 3: ${['Upload', 'Check', 'Matches'][at]}`}>
      {[0, 1, 2].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= at ? 'bg-primary' : 'bg-muted'}`} />)}
    </div>
  )
}

function Stepper({ at }: { at: number }) {
  const steps: [string, ReactNode][] = [['Upload', <CloudUpload key="u" className="size-4" />], ['Check', <ShieldCheck key="c" className="size-4" />], ['Matches', <Sparkles key="m" className="size-4" />]]
  return (
    <ol className="flex items-center gap-2" aria-label="Progress">
      {steps.map(([label, icon], i) => {
        const done = i < at
        const now = i === at
        return (
          <li key={label} className="flex flex-1 items-center gap-2" aria-current={now ? 'step' : undefined}>
            <span className={`grid size-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold ${done ? 'bg-success text-white' : now ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
              {done ? <CheckBold className="size-[18px]" /> : icon}
            </span>
            <span className={`text-[13px] font-semibold ${now ? 'text-foreground' : 'text-muted-foreground'}`}>{label}</span>
            {i < steps.length - 1 && <span className={`h-[2px] flex-1 rounded-full ${done ? 'bg-success' : 'bg-muted'}`} />}
          </li>
        )
      })}
    </ol>
  )
}
