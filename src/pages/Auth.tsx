import { memo, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, CheckBold, Eye, EyeOff, Lock, X } from '../components/icons'
import { Avatar, Brand, CompanyLogo, FitRing, Monogram } from '../components/ui'
import { deleteAccount, logIn, normEmail, signUp, useAccount, validEmail } from '../lib/account'
import { useStore } from '../lib/store'
import { useLinkedInEnabled, useLinkedInMessage } from '../lib/linkedin'
import { LinkedInButton } from '../components/LinkedInButton'

/** Lets someone use the app without an account, for this browser session. */
export const GUEST = 'fitline.guest'

const SLIDES: { title: string; body: string; art: ReactNode }[] = [
  { title: 'Every job, scored for you', body: 'Upload your resume once. nxtrole ranks open roles by how well they fit your skills and experience.', art: <ArtScore /> },
  { title: 'See what you match', body: 'Each role shows the skills you already have and the ones worth learning next.', art: <ArtSkills /> },
  { title: 'Reach the right people', body: 'Find recruiters and peers at the company, nearest to you first, with a message ready to send.', art: <ArtPeople /> },
]

/** First screen: the brand, a three-slide intro you can swipe, then Get started or Log in. */
export function Start() {
  const nav = useNavigate()
  const { account } = useAccount()
  const track = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const go = (i: number) => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' })
  const last = at === SLIDES.length - 1
  // On wide screens the slides run beside the buttons, so there's nothing to step through.
  const wide = () => window.matchMedia('(min-width: 1024px)').matches
  const liOn = useLinkedInEnabled()
  const liMsg = useLinkedInMessage()
  return (
    <AuthShell brand={false}>
      <div className="hidden lg:block">
        <h1 className="text-[40px] leading-[1.08] font-bold tracking-[-0.035em] text-balance">Find the jobs that fit you</h1>
        <p className="mt-3 max-w-[38ch] text-[16px] leading-relaxed text-muted-foreground">Upload your resume once. nxtrole scores every open role for you, shows the skills you match, and finds the people to talk to.</p>
        <ul className="mt-7 space-y-3">
          {SLIDES.map((s) => (
            <li key={s.title} className="flex items-center gap-3 text-[15px] font-medium">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-primary"><CheckBold className="size-3.5" /></span>
              {s.title}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex h-14 items-center justify-between lg:hidden">
        <Brand size={30} />
        {!last && <button type="button" onClick={() => go(SLIDES.length - 1)} className="h-11 rounded-full px-3 text-[15px] font-semibold text-muted-foreground active:bg-muted">Skip</button>}
      </div>

      <div
        ref={track}
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="no-scrollbar -mx-5 flex flex-1 snap-x lg:hidden snap-mandatory overflow-x-auto"
        aria-roledescription="carousel"
      >
        {SLIDES.map((s, i) => (
          <section key={s.title} className="flex w-full shrink-0 snap-center flex-col px-5" aria-roledescription="slide" aria-label={`${i + 1} of ${SLIDES.length}`}>
            <div className="auth-art relative mt-2 grid min-h-[300px] flex-1 place-items-center overflow-hidden rounded-[28px]">{s.art}</div>
            <h1 className="mt-7 text-[28px] leading-[1.12] font-bold tracking-[-0.03em]">{s.title}</h1>
            <p className="mt-2 text-[16px] leading-relaxed text-muted-foreground">{s.body}</p>
          </section>
        ))}
      </div>

      <div className="mt-5 flex justify-center gap-1.5 lg:hidden" role="tablist" aria-label="Intro slides">
        {SLIDES.map((s, i) => (
          <button key={s.title} type="button" role="tab" aria-selected={at === i} aria-label={s.title} onClick={() => go(i)} className={`h-2 rounded-full transition-all duration-300 ${at === i ? 'w-6 bg-primary' : 'w-2 bg-line-strong'}`} />
        ))}
      </div>

      <div className="mt-6 space-y-2.5 lg:mt-9">
        <button type="button" className="btn btn-primary !h-[52px] w-full !rounded-2xl !text-[16px]" onClick={() => (last || wide() ? nav('/signup') : go(at + 1))}>
          <span className="lg:hidden">{last ? 'Get started' : 'Next'}</span>
          <span className="hidden lg:inline">Get started</span>
        </button>
        <button type="button" className="btn btn-outline !h-[52px] w-full !rounded-2xl !text-[16px]" onClick={() => nav('/login')}>
          {account ? `Log in as ${account.name.split(' ')[0]}` : 'Log in'}
        </button>
        {liOn && <LinkedInButton className="!h-[52px] w-full !rounded-2xl !text-[16px]">Continue with LinkedIn</LinkedInButton>}
        {liMsg && <LinkedInNote text={liMsg} />}
        <button type="button" className="h-11 w-full text-[14px] font-medium text-muted-foreground" onClick={() => { sessionStorage.setItem(GUEST, '1'); nav('/welcome') }}>
          Try it without an account
        </button>
      </div>
    </AuthShell>
  )
}

/** Sign up: name, email, password. Then on to your resume. */
export function SignUp() {
  const nav = useNavigate()
  const { profile, setProfile } = useStore()
  const { account } = useAccount()
  const [name, setName] = useState(profile?.name && profile.name !== 'You' ? profile.name : '')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const errs = {
    name: !name.trim() ? 'Enter your name' : '',
    email: !validEmail(email) ? 'Enter a valid email, like you@example.com' : '',
    pw: pw.length < 8 ? 'Use at least 8 characters' : '',
  }
  const ok = !errs.name && !errs.email && !errs.pw
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!ok || busy) return
    // One account per device: a different person signing up starts fresh.
    if (account && account.email !== normEmail(email)) {
      if (!confirm(`This device has an account for ${account.email}. Replace it? Its resume and saved jobs will be removed from this device.`)) return
      deleteAccount()
      setProfile(null)
    }
    setBusy(true)
    await signUp(name, email, pw)
    sessionStorage.removeItem(GUEST)
    nav(profile && (!account || account.email === normEmail(email)) ? '/' : '/welcome', { replace: true })
  }
  return (
    <AuthShell back>
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col lg:flex-none">
        <h1 className="mt-2 text-[28px] leading-tight font-bold tracking-[-0.03em]">Create your account</h1>
        <p className="mt-1.5 text-[15px] text-muted-foreground">Next, add your resume and we'll find roles that fit.</p>
        <LinkedInFirst label="Sign up with LinkedIn" />
        <div className="mt-6 space-y-4">
          <AuthField label="Full name" id="su-name" error={tried ? errs.name : ''}>
            <input id="su-name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ananya Rao" />
          </AuthField>
          <AuthField label="Email" id="su-email" error={tried ? errs.email : ''}>
            <input id="su-email" className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </AuthField>
          <AuthField label="Password" id="su-pw" error={tried ? errs.pw : ''} hint={!tried || !errs.pw ? 'At least 8 characters' : ''}>
            <Password id="su-pw" value={pw} onChange={setPw} autoComplete="new-password" />
          </AuthField>
        </div>
        <DeviceNote />
        <div className="mt-auto pt-6 lg:mt-2">
          <button type="submit" className="btn btn-primary !h-[52px] w-full !rounded-2xl !text-[16px]" disabled={busy}>Create account</button>
          <p className="mt-4 text-center text-[14px] text-muted-foreground">Already have an account? <Link to="/login" replace className="font-semibold text-primary">Log in</Link></p>
        </div>
      </form>
    </AuthShell>
  )
}

/** Log in with the email and password made on this device. */
export function LogIn() {
  const nav = useNavigate()
  const { profile, setProfile } = useStore()
  const { account } = useAccount()
  const [email, setEmail] = useState(account?.email || '')
  const [pw, setPw] = useState('')
  const [error, setError] = useState<'' | 'no-account' | 'wrong-password' | 'empty'>('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (account && !email) setEmail(account.email) }, [account]) // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!validEmail(email) || !pw) return setError('empty')
    setBusy(true)
    const r = await logIn(email, pw)
    setBusy(false)
    if (r !== 'ok') return setError(r)
    nav(profile ? '/' : '/welcome', { replace: true })
  }
  const startOver = () => {
    if (!confirm('Start over on this device? Your account, resume and saved jobs here will be removed. This can’t be undone.')) return
    deleteAccount()
    setProfile(null)
    nav('/start', { replace: true })
  }
  return (
    <AuthShell back={!account}>
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col lg:flex-none">
        {account && <Avatar name={account.name} size={64} className="mt-4" />}
        <h1 className="mt-4 text-[28px] leading-tight font-bold tracking-[-0.03em]">{account ? `Welcome back, ${account.name.split(' ')[0]}` : 'Log in'}</h1>
        <p className="mt-1.5 text-[15px] text-muted-foreground">{account ? 'Enter your password to see your matches.' : 'Use the email and password you signed up with.'}</p>
        <LinkedInFirst label="Log in with LinkedIn" />
        <div className="mt-6 space-y-4">
          <AuthField label="Email" id="li-email" error={error === 'no-account' ? 'No account with this email on this device' : error === 'empty' && !validEmail(email) ? 'Enter your email' : ''}>
            <input id="li-email" className="input" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} placeholder="you@example.com" />
          </AuthField>
          <AuthField label="Password" id="li-pw" error={error === 'wrong-password' ? 'That password isn’t right. Try again.' : error === 'empty' && !pw ? 'Enter your password' : ''}>
            <Password id="li-pw" value={pw} onChange={(v) => { setPw(v); setError('') }} autoComplete="current-password" autoFocus={!!account} />
          </AuthField>
        </div>
        {error === 'no-account' && (
          <p className="mt-3 text-[14px] text-muted-foreground">New here? <Link to="/signup" replace className="font-semibold text-primary">Create an account</Link></p>
        )}
        <div className="mt-auto pt-6 lg:mt-2">
          <button type="submit" className="btn btn-primary !h-[52px] w-full !rounded-2xl !text-[16px]" disabled={busy}>Log in</button>
          <div className="mt-4 flex flex-col items-center gap-2 text-center text-[14px]">
            {account && <button type="button" onClick={startOver} className="font-medium text-muted-foreground">Forgot password? Start over</button>}
            {!account && <p className="text-muted-foreground">New to nxtrole? <Link to="/signup" replace className="font-semibold text-primary">Sign up</Link></p>}
          </div>
        </div>
      </form>
    </AuthShell>
  )
}

// ---------- pieces ----------

function AuthShell({ children, back = false, brand = true }: { children: ReactNode; back?: boolean; brand?: boolean }) {
  const nav = useNavigate()
  return (
    <div className="min-h-dvh bg-card lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-4 lg:p-4">
      <Showcase />
      <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-5 pt-[calc(8px+var(--sat))] pb-[calc(20px+var(--sab))] md:pt-12 lg:min-h-[calc(100dvh-2rem)] lg:justify-center lg:py-10">
        {/* Phones: the brand sits on top of every sign-in screen (wide screens show it on the side panel). */}
        {(back || brand) && (
          <div className="relative -mx-2 flex h-12 items-center">
            {back && <button type="button" onClick={() => nav(-1)} aria-label="Back" className="relative z-10 grid size-11 place-items-center rounded-full active:bg-muted"><ArrowLeft className="size-[22px]" /></button>}
            {brand && <Brand size={26} className="absolute left-1/2 -translate-x-1/2 lg:hidden" />}
          </div>
        )}
        {children}
      </main>
    </div>
  )
}

/** Wide screens only: the intro slides on a panel beside the form, turning every few seconds. */
const Showcase = memo(function Showcase() {
  const [at, setAt] = useState(0)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setAt((n) => (n + 1) % SLIDES.length), 5000)
    return () => clearInterval(t)
  }, [paused])
  return (
    <aside
      className="auth-art sticky top-4 hidden h-[calc(100dvh-2rem)] min-h-[560px] flex-col overflow-hidden rounded-[32px] p-10 lg:flex"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="What nxtrole does"
    >
      <Brand size={30} />
      <div className="relative flex-1">
        {SLIDES.map((s, i) => (
          <div key={s.title} className={`absolute inset-0 grid place-items-center transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none ${i === at ? 'opacity-100' : 'pointer-events-none translate-y-3 opacity-0'}`} aria-hidden={i !== at}>
            <div className="grid w-full max-w-[420px] scale-[1.3] place-items-center">{s.art}</div>
          </div>
        ))}
      </div>
      <div className="relative min-h-[118px]">
        {SLIDES.map((s, i) => (
          <div key={s.title} className={`absolute inset-x-0 top-0 transition-opacity duration-500 motion-reduce:transition-none ${i === at ? 'opacity-100' : 'opacity-0'}`} aria-hidden={i !== at}>
            <h2 className="text-[28px] leading-[1.12] font-bold tracking-[-0.03em]">{s.title}</h2>
            <p className="mt-2 max-w-[46ch] text-[16px] leading-relaxed text-muted-foreground">{s.body}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-1.5" role="tablist" aria-label="Intro slides">
        {SLIDES.map((s, i) => (
          <button key={s.title} type="button" role="tab" aria-selected={at === i} aria-label={s.title} onClick={() => setAt(i)} className={`h-2 rounded-full transition-all duration-300 ${at === i ? 'w-6 bg-primary' : 'w-2 bg-line-strong hover:bg-muted-foreground'}`} />
        ))}
      </div>
    </aside>
  )
})

/** LinkedIn's one-tap way in, above the email form, once LinkedIn keys are set up. */
function LinkedInFirst({ label }: { label: string }) {
  const on = useLinkedInEnabled()
  const msg = useLinkedInMessage()
  return (
    <>
      {msg && <LinkedInNote text={msg} />}
      {on && (
        <>
          <LinkedInButton className="mt-6 h-[52px] w-full !rounded-2xl text-[16px]">{label}</LinkedInButton>
          <div className="mt-5 flex items-center gap-3 text-[13px] text-muted-foreground" aria-hidden="true"><span className="h-px flex-1 bg-border" />or with email<span className="h-px flex-1 bg-border" /></div>
        </>
      )}
    </>
  )
}

function LinkedInNote({ text }: { text: string }) {
  return <p className="mt-4 rounded-xl bg-muted/70 px-3.5 py-2.5 text-[13px] leading-snug font-medium" role="status">{text}</p>
}

function AuthField({ label, id, error, hint, children }: { label: string; id: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className={error ? 'auth-err' : ''}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold">{label}</label>
      {children}
      {error ? <p className="mt-1.5 flex items-center gap-1 text-[13px] font-medium text-danger" role="alert"><X className="size-3.5" />{error}</p>
        : hint ? <p className="mt-1.5 text-[13px] text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

function Password({ id, value, onChange, autoComplete, autoFocus }: { id: string; value: string; onChange: (v: string) => void; autoComplete: string; autoFocus?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input id={id} className="input !pr-12" type={show ? 'text' : 'password'} autoComplete={autoComplete} autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Password" />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-full text-muted-foreground active:bg-muted">
        {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </div>
  )
}

function DeviceNote() {
  return (
    <p className="mt-5 flex items-start gap-2 rounded-xl bg-muted/70 px-3.5 py-3 text-[13px] leading-snug text-muted-foreground">
      <Lock className="mt-px size-4 shrink-0" />
      Your account and resume are saved on this device only. Nothing is sent to our servers.
    </p>
  )
}

// ---------- intro illustrations: real app pieces floating on a soft panel ----------

function ArtScore() {
  return (
    <div className="w-[82%] max-w-[300px] space-y-3">
      <div className="auth-float rounded-2xl bg-card p-4 shadow-[0_18px_40px_-14px_rgb(20_40_90/.35)]">
        <div className="flex items-center gap-3">
          <CompanyLogo name="Stripe" domain="stripe.com" size={40} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">Product Designer</p>
            <p className="text-[13px] text-muted-foreground">Stripe · Bengaluru</p>
          </div>
          <FitRing value={92} size={46} stroke={4.5} />
        </div>
      </div>
      <div className="auth-float ml-6 rounded-2xl bg-card/80 p-3.5 opacity-90 shadow-[0_12px_30px_-14px_rgb(20_40_90/.3)]" style={{ animationDelay: '.6s' }}>
        <div className="flex items-center gap-3">
          <CompanyLogo name="Razorpay" domain="razorpay.com" size={34} />
          <p className="flex-1 truncate text-[14px] font-semibold">UX Designer</p>
          <FitRing value={84} size={38} stroke={4} />
        </div>
      </div>
    </div>
  )
}

function ArtSkills() {
  const rows: [string, boolean][] = [['Figma', true], ['User research', true], ['Prototyping', true], ['Webflow', false]]
  return (
    <div className="auth-float w-[78%] max-w-[280px] rounded-2xl bg-card p-4 shadow-[0_18px_40px_-14px_rgb(20_40_90/.35)]">
      <p className="text-[13px] font-semibold text-muted-foreground"><b className="text-foreground">3 of 4 skills</b> match</p>
      <ul className="mt-3 space-y-2.5">
        {rows.map(([s, on]) => (
          <li key={s} className="flex items-center gap-2.5 text-[15px] font-medium">
            <span className={`grid size-6 place-items-center rounded-full ${on ? 'bg-[var(--tag-green-bg)] text-[var(--tag-green-text)]' : 'bg-muted text-muted-foreground'}`}>{on ? <Check className="size-3.5" /> : <span className="text-[13px] font-bold">+</span>}</span>
            {s}
            {!on && <span className="ml-auto rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">Learn next</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

// Sample people for the intro, with free Unsplash portraits (Unsplash License: free to use, no attribution needed).
const PEOPLE: [string, string, string, string][] = [
  ['Priya Sharma', 'Recruiter', 'teal', '1609371497456-3a55a205d5eb'],
  ['Arjun Mehta', 'Design Lead · Chennai', 'blue', '1649433658557-54cf58577c68'],
  ['Meera Iyer', 'Product Designer', 'green', '1577878317861-2a54eb46ed42'],
]

function Portrait({ name, tint, photo }: { name: string; tint: string; photo: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <Monogram name={name} size={40} tint={tint} />
  return (
    <img
      src={`https://images.unsplash.com/photo-${photo}?w=120&h=120&fit=crop&crop=faces&auto=format&q=75`}
      alt=""
      width={40}
      height={40}
      loading="lazy"
      onError={() => setFailed(true)}
      className="size-10 shrink-0 rounded-full bg-muted object-cover"
    />
  )
}

function ArtPeople() {
  return (
    <div className="auth-float w-[82%] max-w-[300px] rounded-2xl bg-card p-2 shadow-[0_18px_40px_-14px_rgb(20_40_90/.35)]">
      {PEOPLE.map(([n, r, t, photo], i) => (
        <div key={n} className={`flex items-center gap-3 px-2 py-2.5 ${i ? 'border-t border-border' : ''}`}>
          <Portrait name={n} tint={t} photo={photo} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold">{n}</p>
            <p className="truncate text-[12px] text-muted-foreground">{r}</p>
          </div>
          {i === 0 && <span className="rounded-full bg-primary px-3 py-1 text-[12px] font-semibold text-primary-foreground">Message</span>}
        </div>
      ))}
    </div>
  )
}
