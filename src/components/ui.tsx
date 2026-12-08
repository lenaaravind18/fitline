import { useId, useState, type ReactNode } from 'react'
import { coverOf, tintOf, useAvatar, useCover, usePhoto } from '../lib/avatars'
import { logoUrl } from '../lib/jobs'
import { fitTone } from '../lib/match'

/** nxtrole mark: a white lightning bolt on a glossy blue tile, in the style of a macOS app icon. */
export function Logo({ size = 28 }: { size?: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4aa3ff" />
          <stop offset=".55" stopColor="#1f74e8" />
          <stop offset="1" stopColor="#0b4fb8" />
        </linearGradient>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#dbe9ff" />
        </linearGradient>
        <filter id={`${id}s`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="1.6" stdDeviation="1.6" floodColor="#062a66" floodOpacity=".45" />
        </filter>
      </defs>
      <rect width="64" height="64" rx="14.5" fill={`url(#${id}t)`} />
      <rect x=".75" y=".75" width="62.5" height="31" rx="13.8" fill={`url(#${id}h)`} />
      <rect x=".5" y=".5" width="63" height="63" rx="14.2" fill="none" stroke="#fff" strokeOpacity=".18" />
      <path d="M36 8L17 35H30L25 56L47 26H34L40 8Z" fill={`url(#${id}b)`} stroke={`url(#${id}b)`} strokeWidth="2.4" strokeLinejoin="round" filter={`url(#${id}s)`} />
    </svg>
  )
}

/** Logo and name together, as one lockup. */
export function Brand({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Logo size={size} />
      <Wordmark size={Math.round(size * 0.68)} />
    </span>
  )
}

/** The name, set as "nxt" in brand blue and "role" in the text colour: your next role. */
export function Wordmark({ size = 19, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`font-extrabold tracking-[-0.04em] ${className}`} style={{ fontSize: size }} aria-label="nxtrole">
      <span aria-hidden="true" className="text-primary">nxt</span><span aria-hidden="true">role</span>
    </span>
  )
}

const LOGO_TINTS = ['#e8562a', '#5b8fef', '#16c89e', '#a78bfa', '#f0b429', '#f472b6', '#38bdf8']

export function CompanyLogo({ name, domain, size = 48 }: { name: string; domain?: string; size?: number }) {
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const src = logoUrl(domain)
  const tint = LOGO_TINTS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % LOGO_TINTS.length]
  return (
    <div
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-lg light:shadow-[0_0_0_1px_var(--border)] ${src && !failed && !loaded ? 'skeleton' : 'bg-white'}`}
      style={{ width: size, height: size }}
    >
      {src && !failed ? (
        <img src={src} alt="" width={size * 0.62} height={size * 0.62} loading="lazy" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} referrerPolicy="no-referrer" className={`logo-img ${loaded ? 'is-loaded' : ''}`} />
      ) : (
        <span className="grid h-full w-full place-items-center font-bold text-white" style={{ background: tint, fontSize: size * 0.4 }}>
          {name.trim().charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  )
}

/** Profile banner: the chosen colour wash with a soft curved edge, so the avatar sits in a dip. */
export function Cover({ height, className = '', children }: { height: number; className?: string; children?: ReactNode }) {
  const cover = coverOf(useCover())
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ height, background: cover.background }}>
      <svg aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[38%] w-full" viewBox="0 0 400 40" preserveAspectRatio="none">
        <path d="M0 40 L0 22 C 70 6, 150 2, 230 16 S 360 34, 400 14 L400 40 Z" fill="var(--card)" opacity="0.35" />
        <path d="M0 40 L0 30 C 90 14, 170 18, 250 28 S 370 38, 400 26 L400 40 Z" fill="var(--card)" />
      </svg>
      {children}
    </div>
  )
}

/** The user's own picture: their photo, or their initials on the colour they chose. */
export function Avatar({ name, size = 40, className = '' }: { name: string; size?: number; className?: string }) {
  const tint = useAvatar()
  const photo = usePhoto()
  if (photo) return <img src={photo} alt="" aria-hidden="true" width={size} height={size} draggable={false} className={`shrink-0 rounded-full bg-muted object-cover ${className}`} style={{ width: size, height: size }} />
  return <Monogram name={name} size={size} tint={tint} className={className} />
}

export const initialsOf = (name: string) => name.split(/\s+/).filter((w) => w && w !== 'You').slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')

/** Initials on a soft gradient; a person glyph when there is no name yet. */
export function Monogram({ name, size, tint, className = '' }: { name: string; size: number; tint: string; className?: string }) {
  const initials = initialsOf(name)
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-full font-semibold tracking-[0.02em] text-white ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.4, background: tintOf(tint).background }}
      aria-hidden="true"
    >
      {initials || (
        <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} fill="currentColor" opacity={0.92}><circle cx="12" cy="8.5" r="4.2" /><path d="M3.6 21c.7-4.4 4.2-7 8.4-7s7.7 2.6 8.4 7z" /></svg>
      )}
    </div>
  )
}

const TONE_COLOR = { green: 'var(--success)', amber: 'var(--warning)', neutral: 'var(--muted-foreground)' }

/** Round-capped progress ring with the % in the middle. */
export function FitRing({ value, size = 52, stroke = 5, label = true }: { value: number; size?: number; stroke?: number; label?: boolean }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const color = TONE_COLOR[fitTone(value)]
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${value}% fit`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(c * Math.max(value, 2)) / 100} ${c}`}
          style={{ transition: 'stroke-dasharray .6s cubic-bezier(.22,1,.36,1)' }}
        />
      </svg>
      {label && (
        <span className="absolute inset-0 flex items-center justify-center font-mono font-semibold tabular-nums" style={{ fontSize: size * 0.27 }}>
          {value}
          <span className="text-muted-foreground" style={{ fontSize: Math.max(9, size * 0.15) }}>%</span>
        </span>
      )}
    </div>
  )
}

export function Bar({ label, value }: { label: string; value: number }) {
  const color = TONE_COLOR[fitTone(value)]
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
        <span className="text-soft">{label}</span>
        <span className="font-mono font-semibold tabular-nums">{value}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-track">
        <div className="h-full rounded-full" style={{ width: `${Math.max(value, 3)}%`, background: color, transition: 'width .6s cubic-bezier(.22,1,.36,1)' }} />
      </div>
    </div>
  )
}

export function Card({ children, className = '', as: As = 'section' }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article' | 'aside' }) {
  return <As className={`card ${className}`}>{children}</As>
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-[15px] font-bold tracking-tight">{children}</h2>
      {action}
    </div>
  )
}

export type EmptyArt = 'saved' | 'alerts' | 'search' | 'pick'

/** Empty screens: a small scene made of the app's own pieces, one clear line, one way forward. */
export function Empty({ icon, title, body, action, art }: { icon: ReactNode; title: string; body?: string; action?: ReactNode; art?: EmptyArt }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {art ? <EmptyScene art={art} /> : (
        <div className="mb-4 grid size-16 place-items-center rounded-[20px] bg-primary-soft text-primary shadow-[0_10px_30px_-12px_var(--primary)] [&_svg]:size-7">{icon}</div>
      )}
      <p className="text-[17px] font-semibold tracking-[-0.01em]">{title}</p>
      {body && <p className="mt-1.5 max-w-[34ch] text-[14px] leading-relaxed text-pretty text-muted-foreground">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** A mini job card: logo square, two text lines, and a fit ring or a bookmark. */
function MiniCard({ tint, fit, className = '', style }: { tint: string; fit?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`flex w-[168px] items-center gap-2.5 rounded-2xl border border-border bg-card p-2.5 shadow-[0_14px_30px_-14px_rgb(0_0_0/.45)] ${className}`} style={style}>
      <span className="size-8 shrink-0 rounded-[10px]" style={{ background: tint }} />
      <span className="min-w-0 flex-1 space-y-1.5">
        <span className="block h-2 w-[80%] rounded-full bg-[var(--faint)] opacity-80" />
        <span className="block h-1.5 w-[55%] rounded-full bg-[var(--faint)] opacity-45" />
      </span>
      {fit !== undefined && <FitRing value={fit} size={30} stroke={3.5} />}
    </div>
  )
}

function EmptyScene({ art }: { art: EmptyArt }) {
  return (
    <div className="relative mb-6 grid h-[150px] w-[240px] place-items-center" aria-hidden="true">
      <div className="absolute inset-0 rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--primary)_24%,transparent),transparent)]" />
      {art === 'saved' && (
        <>
          <MiniCard tint="#635bff" className="absolute top-3 -rotate-6 opacity-60" />
          <MiniCard tint="#2f6fe4" fit={88} className="auth-float absolute top-[46px] rotate-3" />
          <span className="auth-float absolute top-[30px] right-6 grid size-10 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_10px_24px_-8px_var(--primary)]" style={{ animationDelay: '.4s' }}>
            <svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor"><path d="M5 3.5A1.5 1.5 0 0 1 6.5 2h7A1.5 1.5 0 0 1 15 3.5v13.1a.5.5 0 0 1-.8.4L10 14l-4.2 3a.5.5 0 0 1-.8-.4z" /></svg>
          </span>
        </>
      )}
      {art === 'alerts' && (
        <>
          <span className="absolute size-[104px] rounded-full border border-primary/25" />
          <span className="absolute size-[136px] rounded-full border border-primary/12" />
          <span className="auth-float relative grid size-16 place-items-center rounded-[22px] bg-primary text-primary-foreground shadow-[0_14px_30px_-10px_var(--primary)]">
            <svg viewBox="0 0 20 20" width="30" height="30" fill="currentColor"><path d="M10 2a5 5 0 0 0-5 5v2.8L3.6 13a.6.6 0 0 0 .55.85h11.7a.6.6 0 0 0 .55-.85L15 9.8V7a5 5 0 0 0-5-5m-2 13a2 2 0 1 0 4 0z" /></svg>
          </span>
          <span className="auth-float absolute top-4 right-7 rounded-full bg-card px-2.5 py-1 text-[11px] font-bold text-success shadow-[0_8px_20px_-8px_rgb(0_0_0/.5)]" style={{ animationDelay: '.5s' }}>92% fit</span>
        </>
      )}
      {art === 'search' && (
        <>
          <MiniCard tint="var(--muted)" className="absolute top-4 opacity-50" />
          <MiniCard tint="var(--muted)" className="absolute top-[58px] opacity-30" />
          <span className="auth-float absolute right-8 bottom-4 grid size-14 place-items-center rounded-full bg-card text-primary shadow-[0_14px_30px_-10px_rgb(0_0_0/.55)] ring-1 ring-border">
            <svg viewBox="0 0 20 20" width="26" height="26" fill="currentColor"><path d="M8.5 3a5.5 5.5 0 0 1 4.38 8.83l4.15 4.15a.75.75 0 0 1-1.06 1.06l-4.15-4.15A5.5 5.5 0 1 1 8.5 3m0 1.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8" /></svg>
          </span>
        </>
      )}
      {art === 'pick' && (
        <>
          <MiniCard tint="#16c89e" fit={91} className="absolute top-5 -rotate-2" />
          <MiniCard tint="#f0b429" fit={78} className="absolute top-[66px] rotate-2 opacity-70" />
          <svg className="auth-float absolute right-10 bottom-3 drop-shadow-[0_6px_10px_rgb(0_0_0/.4)]" viewBox="0 0 24 24" width="30" height="30"><path d="M5 3l14 7-6 1.6L10.5 18z" fill="var(--foreground)" stroke="var(--card)" strokeWidth="1.5" strokeLinejoin="round" /></svg>
        </>
      )}
    </div>
  )
}

// Microsoft's own Fluent file-type icons (the ones OneDrive and SharePoint use), served from Microsoft's CDN.
const MS_FILE_ICONS = 'https://res-1.cdn.office.net/files/fabric-cdn-prod_20230815.002/assets/item-types'
const MS_SIZES = [16, 20, 24, 32, 40, 48, 64, 96]

/** The real PDF, Word or text file icon from Microsoft, at the nearest size the CDN has. */
export function FileTypeIcon({ type, size = 20, className = '' }: { type: 'pdf' | 'docx' | 'txt'; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false)
  const at = (n: number) => MS_SIZES.find((s) => s >= n) || 96
  if (failed) return null
  return (
    <img
      src={`${MS_FILE_ICONS}/${at(size)}/${type}.svg`}
      srcSet={`${MS_FILE_ICONS}/${at(size * 2)}/${type}.svg 2x`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
      onError={() => setFailed(true)}
      className={`shrink-0 select-none ${className}`}
    />
  )
}
