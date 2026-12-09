// Scout's daily digest on Home, and the shortlist picker shared with the Scout chat.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { buildDigest, hourLabel, markReady, readRemind, saveRemind, useReady } from '../lib/digest'
import type { Ranked } from '../lib/match'
import { isNative, setDailyReminder } from '../lib/native'
import { useStore } from '../lib/store'
import { Bell, BellRing, CircleCheckFilled, Sparkles } from './icons'
import { Sheet, SheetOption } from './Sheet'
import { CompanyLogo } from './ui'

const today = () => new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })

export function DigestCard() {
  const { profile, ranked, tracked, lastVisit, jobs } = useStore()
  const readyIds = useReady()
  const [picking, setPicking] = useState(false)
  const d = useMemo(() => (profile ? buildDigest(ranked, profile, tracked, lastVisit, readyIds) : null), [ranked, profile, tracked, lastVisit, readyIds])
  if (!profile || !d || !jobs.length) return null
  const top = d.picks.slice(0, 3)
  const quiet = !d.fresh.length && !d.due.length && !d.ready.length

  return (
    <section className="card m-flat overflow-hidden" aria-label="Scout's daily digest">
      <header className="flex items-center gap-3 px-4 pt-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary"><Sparkles className="size-[18px]" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] leading-tight font-bold">Your daily digest</h2>
          <p className="text-[12.5px] text-muted-foreground">{today()}</p>
        </div>
        {isNative && <ReminderButton role={profile.targetRole || ''} />}
      </header>

      <div className="mt-3 grid grid-cols-3 gap-2 px-4">
        <Stat to="/alerts" n={d.fresh.length} label={`new at ${profile.minFit}%+`} />
        <Stat to="/tracker" n={d.due.length} label={d.due.length === 1 ? 'follow-up due' : 'follow-ups due'} tone={d.due.length ? 'warn' : undefined} />
        <Stat to="/tracker" n={d.ready.length} label="ready to apply" tone={d.ready.length ? 'good' : undefined} />
      </div>

      {quiet && !top.length ? (
        <p className="px-4 pt-3 pb-4 text-[13px] text-soft">Nothing new above {profile.minFit}% fit today. Scout checks every careers page again each time you open nxtrole.</p>
      ) : (
        <>
          {top.length > 0 && (
            <>
              <p className="px-4 pt-4 text-[12px] font-semibold text-muted-foreground">{d.picksAreNew ? 'New today' : 'Your best open matches'}</p>
              <ul className="mt-1">
                {top.map((r) => <PickRow key={r.job.id} r={r} />)}
              </ul>
            </>
          )}
          <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
            {d.picks.length > 0 && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setPicking(true)}>
                Shortlist {d.picks.length > 1 ? `top ${Math.min(5, d.picks.length)}` : 'it'}
              </button>
            )}
            {d.ready.length > 0 && <Link to="/tracker" className="btn btn-outline btn-sm">Apply to {d.ready.length} ready</Link>}
            {d.due.length > 0 && <Link to="/scout?q=Who%20should%20I%20follow%20up%20with%3F" className="btn btn-ghost btn-sm">Draft follow-ups</Link>}
          </div>
        </>
      )}
      {picking && <ShortlistSheet picks={d.picks} onClose={() => setPicking(false)} />}
    </section>
  )
}

function Stat({ to, n, label, tone }: { to: string; n: number; label: string; tone?: 'warn' | 'good' }) {
  const color = tone === 'warn' ? 'text-[var(--tag-amber-text)]' : tone === 'good' ? 'text-success' : 'text-foreground'
  return (
    <Link to={to} className="press rounded-xl bg-muted/60 px-3 py-2.5 hover:bg-muted">
      <b className={`block font-mono text-[20px] leading-none font-semibold ${color}`}>{n}</b>
      <span className="mt-1 block text-[11.5px] leading-tight text-muted-foreground">{label}</span>
    </Link>
  )
}

function PickRow({ r }: { r: Ranked }) {
  return (
    <li>
      <Link to={`/jobs/${encodeURIComponent(r.job.id)}`} className="flex items-center gap-3 px-4 py-2 hover:bg-card-hover">
        <CompanyLogo name={r.job.company} domain={r.job.domain} size={34} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold">{r.job.title}</span>
          <span className="block truncate text-[12px] text-muted-foreground">{r.job.company} · {r.job.location}</span>
        </span>
        <span className="font-mono text-[12.5px] font-semibold text-success">{r.fit.overall}%</span>
      </Link>
    </li>
  )
}

/** Tick the roles you want; Scout saves them to My jobs and marks them ready to apply. */
export function ShortlistPicker({ picks, onDone }: { picks: Ranked[]; onDone?: (n: number) => void }) {
  const { track, tracked } = useStore()
  const [chosen, setChosen] = useState<string[]>(() => picks.slice(0, 5).map((r) => r.job.id))
  const [done, setDone] = useState(0)
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  const go = () => {
    const list = picks.filter((r) => chosen.includes(r.job.id))
    for (const r of list) if (!tracked[r.job.id]) track(r.job, 'Saved', r.fit.overall)
    markReady(list.map((r) => r.job.id))
    setDone(list.length)
    onDone?.(list.length)
  }
  if (done) {
    return (
      <div className="flex items-start gap-3 rounded-xl bg-[var(--tag-green-bg)] p-3 text-[13.5px] text-[var(--tag-green-text)]">
        <CircleCheckFilled className="mt-0.5 size-5 shrink-0" />
        <p><b>{done} {done === 1 ? 'role is' : 'roles are'} ready to apply.</b> Each has a tailored resume, cover letter and form answers waiting. <Link to="/tracker" className="font-semibold underline underline-offset-2">Open My jobs</Link></p>
      </div>
    )
  }
  return (
    <div>
      <ul className="space-y-0.5">
        {picks.map((r) => {
          const on = chosen.includes(r.job.id)
          return (
            <li key={r.job.id}>
              <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(r.job.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left active:bg-muted hover:bg-card-hover">
                <span className={`grid size-5 shrink-0 place-items-center rounded-md ${on ? 'bg-primary text-primary-foreground' : 'border-2 border-[var(--input)]'}`} aria-hidden="true">
                  {on && <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.5l3 3 6-7" /></svg>}
                </span>
                <CompanyLogo name={r.job.company} domain={r.job.domain} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold">{r.job.title}</span>
                  <span className="block truncate text-[12px] text-muted-foreground">{r.job.company} · {r.job.location}</span>
                </span>
                <span className="font-mono text-[12.5px] font-semibold text-success">{r.fit.overall}%</span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="mt-3 flex items-center gap-3 px-2">
        <button type="button" className="btn btn-primary btn-sm" disabled={!chosen.length} onClick={go}>Shortlist {chosen.length || ''}</button>
        <p className="text-[12px] text-muted-foreground">Saved to My jobs, ready to apply. Nothing is sent.</p>
      </div>
    </div>
  )
}

function ShortlistSheet({ picks, onClose }: { picks: Ranked[]; onClose: () => void }) {
  return (
    <Sheet title="Shortlist with Scout" onClose={onClose}>
      <div className="px-2 pb-3">
        <p className="px-2 pb-2 text-[13px] text-soft">Untick any you don't want. Scout gets a tailored resume, cover letter and form answers ready for each.</p>
        <ShortlistPicker picks={picks} />
      </div>
    </Sheet>
  )
}

const HOURS = [7, 8, 9, 10, 12, 18, 20]

function ReminderButton({ role }: { role: string }) {
  const [r, setR] = useState(readRemind)
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState('')
  const pick = async (on: boolean, hour: number) => {
    const res = await setDailyReminder(on, hour, role)
    if (res === 'ok') { const next = { on, hour }; saveRemind(next); setR(next); setMsg(on ? `Scout will remind you every day at ${hourLabel(hour)}.` : 'Daily reminder is off.') }
    else if (res === 'denied') setMsg('Notifications are off for nxtrole. Turn them on in your phone settings, then try again.')
    else setMsg('Update the nxtrole app to get daily reminders.')
  }
  return (
    <>
      <button type="button" onClick={() => { setMsg(''); setOpen(true) }} className={`btn btn-sm ${r.on ? 'btn-outline' : 'btn-ghost'} shrink-0`} aria-label={r.on ? `Daily reminder at ${hourLabel(r.hour)}` : 'Set a daily reminder'}>
        {r.on ? <BellRing className="size-4 text-primary" /> : <Bell className="size-4" />}{r.on ? hourLabel(r.hour) : 'Remind me'}
      </button>
      {open && (
        <Sheet title="Daily reminder" onClose={() => setOpen(false)}>
          <p className="px-3 pb-1 text-[13px] text-soft">A notification each day to check your new matches and follow-ups.</p>
          {HOURS.map((h) => <SheetOption key={h} label={hourLabel(h)} selected={r.on && r.hour === h} onSelect={() => pick(true, h)} />)}
          <SheetOption label="Off" selected={!r.on} onSelect={() => pick(false, r.hour)} />
          {msg && <p className="px-3 pt-2 pb-3 text-[13px] font-medium" role="status">{msg}</p>}
        </Sheet>
      )}
    </>
  )
}
