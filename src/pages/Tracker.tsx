import { ChevronLeft, ChevronRight, CircleCheckFilled, ExternalLink, KanbanSquare, Trash2 } from '../components/icons'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CompanyLogo, Empty } from '../components/ui'
import type { Job } from '../lib/jobs'
import { useReady } from '../lib/digest'
import { timeAgo } from '../lib/match'
import { STAGES, useStore, type Stage, type Tracked } from '../lib/store'
import { useIsPhone } from '../lib/useMedia'

const STAGE_TONE: Record<Stage, string> = { Saved: 'tag-neutral', Applied: 'tag-blue', Interview: 'tag-purple', Offer: 'tag-green', Closed: 'tag-red' }
const STAGE_HINT: Record<Stage, string> = {
  Saved: 'Roles you want to look at again',
  Applied: 'Waiting to hear back',
  Interview: 'In conversation',
  Offer: 'Congratulations',
  Closed: 'Rejected, withdrawn or filled',
}

export function Tracker() {
  const { tracked, track } = useStore()
  const [dragId, setDragId] = useState<string | null>(null)
  const [over, setOver] = useState<Stage | null>(null)
  const items = Object.entries(tracked).sort((a, b) => +new Date(b[1].updatedAt) - +new Date(a[1].updatedAt))
  const phone = useIsPhone()
  const [tab, setTab] = useState<Stage>('Saved')

  const move = (id: string, stage: Stage) => {
    const t = tracked[id]
    if (t && t.stage !== stage) track(t.job as Job, stage)
  }

  return (
    <div className="pb-tabbar mx-auto max-w-[1180px] px-4 pt-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight max-md:sr-only">Application tracker</h1>
          <p className="text-[13.5px] text-muted-foreground"><span className="hidden md:inline">Drag a card to move it, or use the arrows. </span><span className="md:hidden">Use the arrows to move a role along. </span>Everything stays on this device.</p>
        </div>
        <div className="hidden gap-2 text-[12.5px] md:flex">
          {STAGES.map((s) => (
            <span key={s} className={`tag ${STAGE_TONE[s]}`}>{s} {items.filter(([, t]) => t.stage === s).length}</span>
          ))}
        </div>
      </div>

      {!items.length ? (
        <div className="card">
          <Empty art="saved" icon={<KanbanSquare className="size-5" />} title="Nothing tracked yet" body="Save a role from your matches and it lands here. Applying from a job page moves it to Applied." action={<Link to="/" className="btn btn-primary btn-sm">Browse matches</Link>} />
        </div>
      ) : phone ? (
        <>
          <div className="m-seg mb-3" role="tablist" aria-label="Stages">
            {STAGES.map((s) => {
              const n = items.filter(([, t]) => t.stage === s).length
              return (
                <button key={s} type="button" role="tab" aria-selected={tab === s} onClick={() => setTab(s)}>
                  {s} <span className="n">{n}</span>
                </button>
              )
            })}
          </div>
          <p className="mb-2 text-[12.5px] text-muted-foreground">{STAGE_HINT[tab]}</p>
          <div className="flex flex-col gap-2">
            {items.filter(([, t]) => t.stage === tab).map(([id, t]) => {
              const si = STAGES.indexOf(t.stage)
              return <TrackCard key={id} id={id} t={t} onDrag={() => {}} prev={STAGES[si - 1]} next={STAGES[si + 1]} onMove={(s) => move(id, s)} onRemove={() => track(t.job as Job, null)} />
            })}
            {!items.some(([, t]) => t.stage === tab) && <p className="card py-10 max-md:!rounded-2xl text-center text-[13.5px] text-muted-foreground">Nothing in {tab} yet.</p>}
          </div>
        </>
      ) : (
        <div className="flex snap-x gap-3 overflow-x-auto pb-3">
          {STAGES.map((stage, si) => {
            const col = items.filter(([, t]) => t.stage === stage)
            return (
              <section
                key={stage}
                aria-label={stage}
                onDragOver={(e) => { e.preventDefault(); setOver(stage) }}
                onDragLeave={() => setOver((o) => (o === stage ? null : o))}
                onDrop={() => { if (dragId) move(dragId, stage); setDragId(null); setOver(null) }}
                className={`flex w-[272px] shrink-0 snap-start flex-col rounded-xl bg-muted/50 p-2 transition-shadow light:bg-[#ecebe7] ${over === stage ? 'shadow-[inset_0_0_0_2px_var(--primary)]' : ''}`}
              >
                <header className="px-2 pt-1 pb-2">
                  <p className="flex items-center justify-between text-[13.5px] font-bold">{stage}<span className="font-mono text-[12px] font-medium text-muted-foreground">{col.length}</span></p>
                  <p className="text-[11.5px] text-muted-foreground">{STAGE_HINT[stage]}</p>
                </header>
                <div className="flex min-h-[120px] flex-col gap-2">
                  {col.map(([id, t]) => (
                    <TrackCard key={id} id={id} t={t} onDrag={setDragId} prev={STAGES[si - 1]} next={STAGES[si + 1]} onMove={(s) => move(id, s)} onRemove={() => track(t.job as Job, null)} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

function TrackCard({ id, t, onDrag, prev, next, onMove, onRemove }: { id: string; t: Tracked; onDrag: (id: string | null) => void; prev?: Stage; next?: Stage; onMove: (s: Stage) => void; onRemove: () => void }) {
  const { setNote } = useStore()
  const [noteOpen, setNoteOpen] = useState(false)
  const ready = useReady().includes(id) && t.stage === 'Saved'
  return (
    <article draggable={!('ontouchstart' in window)} onDragStart={() => onDrag(id)} onDragEnd={() => onDrag(null)} className="card cursor-grab p-3 active:cursor-grabbing max-md:!rounded-2xl max-md:p-4">
      <div className="flex gap-2.5">
        <CompanyLogo name={t.job.company} domain={t.job.domain} size={34} />
        <div className="min-w-0 flex-1">
          <Link to={`/jobs/${encodeURIComponent(id)}`} className="line-clamp-2 text-[13.5px] leading-snug font-semibold hover:text-primary hover:underline">{t.job.title}</Link>
          <p className="truncate text-[12px] text-muted-foreground">{t.job.company} · {t.job.location}</p>
        </div>
        {t.fit !== undefined && <span className="font-mono text-[12px] font-semibold text-success">{t.fit}%</span>}
      </div>
      {t.note && !noteOpen && <p className="mt-2 rounded-md bg-muted px-2 py-1.5 text-[12px] text-soft">{t.note}</p>}
      {ready && (
        <div className="mt-2 flex items-center gap-2 rounded-md bg-[var(--tag-green-bg)] px-2.5 py-2 text-[12px] text-[var(--tag-green-text)]">
          <CircleCheckFilled className="size-4 shrink-0" />
          <span className="flex-1">Ready: resume, cover letter and answers prepared</span>
          <Link to={`/jobs/${encodeURIComponent(id)}?apply=1`} className="font-semibold underline underline-offset-2">Apply</Link>
        </div>
      )}
      <Nudge t={t} />
      {noteOpen && (
        <textarea autoFocus rows={2} className="input mt-2 text-[12.5px]" defaultValue={t.note} placeholder="Recruiter name, next step, salary…" onBlur={(e) => { setNote(id, e.target.value.trim()); setNoteOpen(false) }} aria-label="Note" />
      )}
      <div className="mt-2 flex items-center gap-0.5 text-muted-foreground">
        <span className="mr-auto text-[11.5px]">{timeAgo(t.updatedAt)}</span>
        <button type="button" className="rounded px-1.5 py-1 text-[11.5px] max-md:h-10 max-md:rounded-full max-md:px-3 hover:bg-muted hover:text-foreground" onClick={() => setNoteOpen(true)}>Note</button>
        <a href={t.job.url} target="_blank" rel="noopener noreferrer" className="rounded p-1 max-md:grid max-md:size-10 max-md:place-items-center max-md:rounded-full max-md:p-0 hover:bg-muted hover:text-foreground" aria-label="Open posting"><ExternalLink className="size-3.5" /></a>
        <button type="button" className="rounded p-1 max-md:grid max-md:size-10 max-md:place-items-center max-md:rounded-full max-md:p-0 hover:bg-muted hover:text-foreground disabled:opacity-30" disabled={!prev} onClick={() => prev && onMove(prev)} aria-label={prev ? `Move to ${prev}` : undefined}><ChevronLeft className="size-4" /></button>
        <button type="button" className="rounded p-1 max-md:grid max-md:size-10 max-md:place-items-center max-md:rounded-full max-md:p-0 hover:bg-muted hover:text-foreground disabled:opacity-30" disabled={!next} onClick={() => next && onMove(next)} aria-label={next ? `Move to ${next}` : undefined}><ChevronRight className="size-4" /></button>
        <button type="button" className="rounded p-1 max-md:grid max-md:size-10 max-md:place-items-center max-md:rounded-full max-md:p-0 hover:bg-muted hover:text-danger" onClick={onRemove} aria-label="Remove from tracker"><Trash2 className="size-3.5" /></button>
      </div>
    </article>
  )
}

const DAY = 86400000

/** The next thing to send: a follow-up a week after applying, a thank-you after an interview. */
function Nudge({ t }: { t: Tracked }) {
  const { profile } = useStore()
  const [copied, setCopied] = useState(false)
  const days = Math.floor((Date.now() - +new Date(t.updatedAt)) / DAY)
  const me = profile?.name && profile.name !== 'You' ? profile.name : '[Your name]'
  let label = '', text = ''
  if (t.stage === 'Applied' && days >= 7) {
    label = `No reply in ${days} days. Send a short follow-up.`
    text = `Hi [Name],

I applied for the ${t.job.title} role at ${t.job.company} about ${days < 14 ? 'a week' : `${Math.round(days / 7)} weeks`} ago and wanted to check in. I'm still very interested and happy to share anything that helps, including work samples or references.

Job post: ${t.job.url}

Thanks,
${me}`
  } else if (t.stage === 'Interview' && days <= 3) {
    label = 'Send a thank-you within a day of the interview.'
    text = `Hi [Name],

Thank you for taking the time to talk about the ${t.job.title} role today. I enjoyed hearing about the team's work and I'm even more excited about the chance to contribute at ${t.job.company}.

Please let me know if there's anything else I can share.

Best,
${me}`
  } else return null
  const copy = async () => {
    try { await navigator.clipboard.writeText(text) } catch { return }
    setCopied(true); setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div className="mt-2 rounded-md border border-[var(--tag-amber-border)] bg-[var(--tag-amber-bg)] px-2.5 py-2 text-[12px] text-[var(--tag-amber-text)]">
      <p>{label}</p>
      <button type="button" onClick={copy} className="mt-1 font-semibold underline underline-offset-2">{copied ? 'Copied' : t.stage === 'Applied' ? 'Copy follow-up message' : 'Copy thank-you note'}</button>
    </div>
  )
}

