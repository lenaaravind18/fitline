// The shortlist picker used in the Scout chat, and the daily reminder button (Android).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { hourLabel, markReady, readRemind, saveRemind } from '../lib/digest'
import type { Ranked } from '../lib/match'
import { setDailyReminder } from '../lib/native'
import { useStore } from '../lib/store'
import { Bell, BellRing, CircleCheckFilled } from './icons'
import { Sheet, SheetOption } from './Sheet'
import { CompanyLogo } from './ui'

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

const HOURS = [7, 8, 9, 10, 12, 18, 20]

export function ReminderButton({ role }: { role: string }) {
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
      <button type="button" onClick={() => { setMsg(''); setOpen(true) }} className={`btn btn-sm btn-ghost shrink-0 px-2 ${r.on ? 'text-primary' : 'text-muted-foreground'}`} title={r.on ? `Reminder at ${hourLabel(r.hour)}` : 'Daily reminder'} aria-label={r.on ? `Daily reminder at ${hourLabel(r.hour)}` : 'Set a daily reminder'}>
        {r.on ? <BellRing className="size-[18px]" /> : <Bell className="size-[18px]" />}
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
