import { Check } from './icons'
import { useEffect, useRef, useState } from 'react'
import { onTrack } from '../lib/match'
import type { Profile } from '../lib/parse'
import { useStore } from '../lib/store'

export const PARSE_STAGES = ['Opening your file', 'Reading the text', 'Finding your skills', 'Working out your role and level', 'Counting your years of experience']
/** How long each stage shows. The caller keeps the loader up for at least all of them. */
export const STAGE_MS = 520

/** Seconds left from how fast progress has moved so far. Smoothed so it doesn't jump around. */
function useEta(pct: number) {
  const start = useRef(Date.now())
  const [eta, setEta] = useState<number>()
  useEffect(() => {
    const spent = (Date.now() - start.current) / 1000
    if (pct < 4 || spent < 0.4) return
    const raw = (spent / pct) * (100 - pct)
    setEta((e) => (e === undefined ? raw : e * 0.6 + raw * 0.4))
  }, [pct])
  if (pct >= 100) return 'Done'
  if (eta === undefined) return 'Estimating time…'
  if (eta < 1.5) return 'Almost done'
  return `About ${Math.ceil(eta)} s left`
}

function Progress({ title, sub, pct, stages, stage, details, doc = true, left }: { title: string; sub?: string; pct: number; stages: string[]; stage: number; details?: (string | undefined)[]; doc?: boolean; left?: string }) {
  const shown = Math.round(pct)
  const guess = useEta(shown)
  const eta = left ?? guess
  return (
    <div className="mt-5 rounded-lg border border-input bg-background/40 px-5 py-6" role="status" aria-live="polite" aria-busy={pct < 100}>
      <div className="flex items-center gap-4">
        {doc ? (
          <div className="relative h-[76px] w-[60px] shrink-0 overflow-hidden rounded-[6px] border border-input bg-card" aria-hidden="true">
            <div className="space-y-[5px] p-2">
              <div className="h-[5px] w-[60%] rounded-full bg-[var(--faint)]" />
              <div className="h-[3px] w-[40%] rounded-full bg-[var(--faint)] opacity-60" />
              {[90, 75, 85, 60, 80, 70, 50].map((w, i) => (
                <div key={i} className="h-[3px] rounded-full bg-[var(--faint)] opacity-60" style={{ width: `${w}%` }} />
              ))}
            </div>
            <div className="scan-line pointer-events-none absolute inset-x-0 top-0 h-5" />
          </div>
        ) : (
          <div className="relative grid size-[60px] shrink-0 place-items-center" aria-hidden="true">
            <svg viewBox="0 0 60 60" className="absolute inset-0 -rotate-90">
              <circle cx="30" cy="30" r="26" fill="none" stroke="var(--muted)" strokeWidth="5" />
              <circle cx="30" cy="30" r="26" fill="none" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round" className="transition-[stroke-dashoffset] duration-500 ease-out" strokeDasharray={163.4} strokeDashoffset={163.4 * (1 - shown / 100)} />
            </svg>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-medium">{title}</p>
          {sub && <p className="truncate text-[12.5px] text-muted-foreground">{sub}</p>}
        </div>
        <div className="text-right">
          <p className="font-mono text-[22px] leading-none font-semibold tabular-nums">{shown}%</p>
          <p className="mt-1 text-[11.5px] whitespace-nowrap text-muted-foreground">{eta}</p>
        </div>
      </div>

      <ol className="mt-5 space-y-2.5">
        {stages.map((label, i) => {
          const done = i < stage || pct >= 100
          const active = i === stage && pct < 100
          return (
            <li key={label} className={`flex items-start gap-2.5 text-[13px] transition-colors duration-300 ${done ? 'text-soft' : active ? 'font-medium text-foreground' : 'text-faint'}`}>
              <span className="mt-px grid size-4 shrink-0 place-items-center" aria-hidden="true">
                {done ? (
                  <Check className="size-3.5 text-success" />
                ) : active ? (
                  <span className="size-3.5 animate-spin rounded-full border-[1.5px] border-[var(--faint)] border-t-primary" />
                ) : (
                  <span className="size-1.5 rounded-full bg-[var(--faint)]" />
                )}
              </span>
              <span className="min-w-0">
                {label}
                {details?.[i] && (done || active) && <span className="block text-[12px] font-normal text-muted-foreground">{details[i]}</span>}
              </span>
            </li>
          )
        })}
      </ol>
      <div className="mt-5 h-[4px] overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out" style={{ width: `${shown}%` }} />
      </div>
    </div>
  )
}

/** Resume being scanned, with the parsing stages ticking off underneath. */
export function ParseLoader({ fileName }: { fileName?: string }) {
  // Progress comes from the clock, so it stays right even when timers are slowed in a background tab.
  const started = useRef(Date.now())
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(t)
  }, [])
  const total = PARSE_STAGES.length * STAGE_MS
  const spent = now - started.current
  const pct = Math.min(99, Math.max(4, (spent / total) * 100))
  const stage = Math.min(PARSE_STAGES.length - 1, Math.floor(spent / STAGE_MS))
  const secs = Math.max(0, (total - spent) / 1000)
  return <Progress title="Reading your resume" sub={fileName} pct={pct} stages={PARSE_STAGES} stage={stage} left={secs < 0.6 ? 'Almost done' : `About ${secs.toFixed(1)} s left`} />
}

/**
 * After the resume is confirmed: live progress while the job feed loads and gets ranked.
 * Uses the real feed (sources checked, roles read) and calls `onDone` once the ranking is ready.
 */
export function MatchLoader({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const { feed, jobs, ranked, loading } = useStore()
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 450)
    return () => clearInterval(t)
  }, [])

  const total = feed.length || 1
  const checked = feed.filter((f) => f.state !== 'loading').length
  const fetched = loading ? checked / total : 1
  const mine = ranked.filter((r) => onTrack(r.fit))
  const strong = ranked.filter((r) => r.fit.overall >= profile.minFit).length
  const role = profile.targetRole || 'your role'

  // The stages after fetching are quick, so give each a short visible beat.
  // Fetching counts as finished once every source answered and the loader has shown for a moment.
  const fetchedAt = useRef<number | null>(null)
  if (fetchedAt.current === null && fetched >= 1 && tick >= 3) fetchedAt.current = tick
  const ranking = fetchedAt.current === null ? 0 : Math.min(4, Math.floor((tick - fetchedAt.current) / 2) + 1)
  const stage = ranking
  const pct = ranking === 0 ? Math.round(Math.min(fetched, tick >= 3 ? 1 : 0.9) * 70 * Math.min(1, (tick + 1) / 4)) : ranking >= 4 && tick - fetchedAt.current! >= 8 ? 100 : 70 + ranking * 7

  const stages = ['Checking company careers pages', `Keeping roles like ${role}`, `Matching your ${profile.skills.length} skills`, `Comparing your ${profile.years >= 1 ? `${Math.round(profile.years)} years` : 'experience'} and level`, 'Ranking by fit']
  const details = [
    `${checked} of ${total} sources · ${jobs.length.toLocaleString('en-IN')} roles read`,
    `${mine.length.toLocaleString('en-IN')} roles in your field`,
    profile.skills.slice(0, 5).join(', '),
    profile.experience[0]?.title ? `Latest: ${profile.experience[0].title}` : undefined,
    `${strong} strong matches`,
  ]

  const done = pct >= 100
  useEffect(() => {
    if (!done) return
    const t = setTimeout(onDone, 700)
    return () => clearTimeout(t)
  }, [done, onDone])

  return <Progress title="Finding your jobs" sub={`For ${role}${profile.location ? ` · ${profile.location}` : ''}`} pct={Math.max(pct, 3)} stages={stages} stage={stage} details={details} doc={false} />
}
