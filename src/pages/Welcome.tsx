import { ArrowRight, Check, CloudUpload, FileText, Lock, ShieldCheck, Sparkles, TriangleAlert, X } from '../components/icons'
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { MatchLoader, PARSE_STAGES, ParseLoader, STAGE_MS } from '../components/ParseLoader'
import { ProfileEditor } from '../components/ProfileEditor'
import { CompanyLogo, FileTypeIcon, Logo } from '../components/ui'
import { KaisOrb } from '../components/Orb'
import { BOARDS } from '../lib/jobs'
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

const HEADLINE = 'Find the jobs that fit your resume.'

// One logo per company for the "Roles from" strip.
const LOGOS = BOARDS.filter((b, i, a) => b.domain && a.findIndex((x) => x.company === b.company) === i).slice(0, 18)

type Step = 'drop' | 'reading' | 'review' | 'matching'

export function Welcome() {
  const { setProfile, jobs, profile } = useStore()
  const nav = useNavigate()
  const [step, setStep] = useState<Step>(profile ? 'review' : 'drop')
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
    <header className="mx-auto flex h-16 max-w-[1180px] items-center gap-2.5 px-5 pt-[env(safe-area-inset-top)]" style={{ boxSizing: 'content-box' }}>
      <Logo size={28} />
      <span className="text-[16px] font-bold tracking-tight">Fitwise</span>
      {profile ? (
        <button type="button" onClick={() => nav(-1)} className="ml-auto grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Close">
          <X className="size-5" />
        </button>
      ) : (
        <span className="ml-auto rounded-full px-3 py-1.5 text-[12.5px] font-medium text-soft shadow-[inset_0_0_0_1px_var(--border)]">Free, no sign-up</span>
      )}
    </header>
  )

  // After the resume is read: one focused column with a progress bar on top.
  if (step === 'review' || step === 'matching') {
    return (
      <div className="min-h-dvh pb-[calc(48px+env(safe-area-inset-bottom))]">
        {header}
        <main className="mx-auto max-w-[620px] px-3 pt-2 sm:px-5 sm:pt-6">
          <Stepper at={step === 'review' ? 1 : 2} />
          <section className="card fade-in mt-4 overflow-hidden !rounded-[24px]">
            {step === 'review' && draft && (
              <div className="p-5 sm:p-7">
                <h1 className="text-[22px] font-bold tracking-[-0.02em]">Check what we found</h1>
                <p className="mt-1 mb-5 flex items-start gap-1.5 text-[13.5px] text-muted-foreground">
                  <ShieldCheck className="mt-px size-4 shrink-0 text-success" />
                  <span>{draft.fileName ? `From ${draft.fileName === 'sample-resume.txt' ? 'the sample resume' : draft.fileName}. ` : ''}Fix anything we got wrong. You can change it later.</span>
                </p>
                {draft.experience.length > 0 && (
                  <div className="mb-5 rounded-2xl bg-muted/60 p-4">
                    <p className="mb-2 text-[11px] font-semibold tracking-[.09em] text-muted-foreground uppercase">Roles we found</p>
                    <ul className="space-y-1.5 text-[13.5px]">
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
              </div>
            )}
            {step === 'matching' && draft && (
              <div className="p-5 sm:p-7">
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
          {step === 'review' && draft && (
            // Sticky on phones so the main action is always under the thumb.
            <div className="sticky bottom-0 z-10 -mx-3 mt-4 flex gap-2 bg-background/90 px-3 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] backdrop-blur-xl sm:static sm:mx-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
              <button type="button" className="btn btn-outline !h-12" onClick={() => { setStep('drop'); setDraft(null) }}>Use another resume</button>
              <button type="button" className="btn btn-primary !h-12 flex-1" onClick={finish} disabled={!draft.skills.length && !draft.targetRole}>
                Show my matches <ArrowRight className="size-4" />
              </button>
            </div>
          )}
        </main>
      </div>
    )
  }

  // Start page: UI Arc style hero panel with the upload card inside it.
  return (
    <div className="min-h-dvh overflow-x-clip pb-[calc(40px+env(safe-area-inset-bottom))]">
      {header}

      <main className="px-2.5 sm:px-4">
        <section className="arc-panel relative mx-auto max-w-[1180px] overflow-hidden rounded-[28px] px-4 pt-12 pb-6 sm:rounded-[32px] sm:px-8 sm:pt-20 sm:pb-12">
          <div className="arc-blob arc-blob-a" aria-hidden="true" />
          <div className="arc-blob arc-blob-b" aria-hidden="true" />
          <div className="arc-blob arc-blob-c" aria-hidden="true" />

          <div className="relative mx-auto max-w-[680px] text-center">
            {/* The Kais sphere listens; it switches to thinking while your resume is read. */}
            <div className="arc-word mb-6 flex justify-center sm:mb-7" style={{ ['--i' as string]: 0 }}>
              <KaisOrb size={92} busy={step === 'reading'} />
            </div>
            <p className="arc-word mx-auto inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-[12.5px] font-semibold text-soft shadow-[0_0_0_1px_rgb(0_0_0/.06)] backdrop-blur" style={{ ['--i' as string]: 0 }}>
              <Sparkles className="size-3.5 text-primary" />Free resume-to-job matching
            </p>
            <h1 className="mt-5 text-[38px] leading-[1.04] font-semibold tracking-[-0.045em] text-balance sm:text-[60px]">
              {HEADLINE.split(' ').map((w, i) => (
                <span key={i} className="arc-word inline-block" style={{ ['--i' as string]: i + 1 }}>{w}&nbsp;</span>
              ))}
            </h1>
            <p className="arc-word mx-auto mt-4 max-w-[46ch] text-[15.5px] leading-relaxed text-pretty text-soft sm:text-[17px]" style={{ ['--i' as string]: 8 }}>
              Fitwise ranks {jobs.length ? <b className="font-semibold text-foreground tabular-nums">{jobs.length.toLocaleString('en-IN')} open roles</b> : 'open roles'} from {companies ? <b className="font-semibold text-foreground tabular-nums">{companies} companies</b> : 'company careers pages'} against your skills, experience and the role you want.
            </p>
          </div>

          {/* Upload card */}
          <div className="arc-word relative mx-auto mt-8 max-w-[460px] rounded-[24px] bg-white p-2 shadow-[0_1px_2px_rgb(0_0_0/.06),0_24px_60px_-12px_rgb(20_30_60/.25)] sm:mt-10" style={{ ['--i' as string]: 10 }}>
            {step === 'reading' ? (
              <div className="p-4">
                <FileRow name={readingName === 'sample-resume.txt' ? 'Sample resume' : readingName || 'Pasted text'} />
                <ParseLoader fileName={readingName === 'sample-resume.txt' ? 'Sample resume' : readingName} />
              </div>
            ) : paste ? (
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <label htmlFor="paste" className="text-[14px] font-semibold">Paste your resume text</label>
                  <button type="button" onClick={() => setPaste(false)} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Back to upload"><X className="size-4" /></button>
                </div>
                <textarea id="paste" rows={9} className="input mt-2 !rounded-2xl font-mono text-[12.5px]" value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Copy everything from your resume and paste it here" />
                <button type="button" className="arc-cta mt-3 w-full" disabled={pasted.trim().length < 80} onClick={() => read(async () => pasted)}>
                  Read my resume <ArrowRight className="size-4" />
                </button>
              </div>
            ) : (
              <>
                <div
                  onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]) }}
                  onClick={() => input.current?.click()}
                  className={`group flex cursor-pointer flex-col items-center rounded-[18px] border-[1.5px] border-dashed px-5 pt-8 pb-6 text-center transition-colors duration-200 ${drag ? 'border-primary bg-primary-soft' : 'border-[#d5d8de] bg-[#fafafa] hover:border-[#b9bec8]'}`}
                >
                  <span className={`grid size-14 place-items-center rounded-2xl transition-transform duration-300 group-hover:-translate-y-0.5 ${drag ? 'bg-primary text-white' : 'bg-primary-soft text-primary'}`}>
                    <CloudUpload className="size-7" />
                  </span>
                  <p className="mt-4 text-[16px] font-semibold tracking-tight">{drag ? 'Drop it here' : 'Upload your resume'}</p>
                  <p className="mt-1 text-[13px] text-muted-foreground"><span className="hidden md:inline">Drag it here or choose a file. </span>PDF or .txt, up to 10 MB</p>
                  <button type="button" className="arc-cta mt-5" onClick={(e) => { e.stopPropagation(); input.current?.click() }}>
                    Choose a file <ArrowRight className="size-4" />
                  </button>
                  <input ref={input} type="file" accept=".pdf,.txt,.md,application/pdf,text/plain" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button type="button" className="arc-ghost" onClick={() => { setPaste(true); setError('') }}><FileText className="size-4" />Paste text</button>
                  <button type="button" className="arc-ghost" onClick={() => read(async () => SAMPLE, 'sample-resume.txt')}><Sparkles className="size-4" />Try a sample</button>
                </div>
              </>
            )}

            {error && (
              <div role="alert" className="fade-in m-2 mt-3 flex gap-3 rounded-2xl bg-[#fef2f2] p-3.5 text-left">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#fde2e2] text-[#b42318]"><TriangleAlert className="size-[18px]" /></span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[#912018]">Couldn't read that resume</p>
                  <p className="mt-0.5 text-[13px] leading-snug text-[#b42318]">{error}</p>
                </div>
              </div>
            )}

            <p className="flex items-center justify-center gap-1.5 px-3 pt-3 pb-2 text-[12.5px] text-muted-foreground">
              <Lock className="size-3.5" />Read on your device. Never uploaded.
            </p>
          </div>

          <p className="relative mt-6 text-center text-[12.5px] text-muted-foreground">No account, no card, and you never pay to apply.</p>
        </section>

        {/* Where the roles come from */}
        <div className="mx-auto mt-10 max-w-[1180px] text-center">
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
        <ol className="mx-auto mt-10 grid max-w-[1180px] gap-3 px-1 sm:grid-cols-3">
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

/** Uploaded-file row shown while the resume is read, like an upload manager. */
function FileRow({ name }: { name: string }) {
  const pdf = /\.pdf$/i.test(name)
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-[#f6f7f9] p-3">
      <FileTypeIcon type={pdf ? 'pdf' : 'txt'} size={32} />
      <div className="min-w-0 flex-1 text-left">
        <p className="truncate text-[13.5px] font-semibold">{name}</p>
        <p className="text-[12px] text-muted-foreground">Uploaded to this device only</p>
      </div>
      <span className="grid size-7 place-items-center rounded-full bg-[#16a34a] text-white"><Check className="size-4" /></span>
    </div>
  )
}

/** Upload → Check → Matches. */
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
              {done ? <Check className="size-4" /> : icon}
            </span>
            <span className={`text-[13px] font-semibold ${now ? 'text-foreground' : 'text-muted-foreground'}`}>{label}</span>
            {i < steps.length - 1 && <span className={`h-[2px] flex-1 rounded-full ${done ? 'bg-success' : 'bg-muted'}`} />}
          </li>
        )
      })}
    </ol>
  )
}
