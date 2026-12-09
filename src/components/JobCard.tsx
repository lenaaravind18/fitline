import { Bookmark, BookmarkCheck, CircleCheck, EyeOff, MapPin, X } from './icons'
import { Link } from 'react-router-dom'
import type { Ranked } from '../lib/match'
import { fitTone, isFresh, timeAgo } from '../lib/match'
import { useIsPhone } from '../lib/useMedia'
import { useStore } from '../lib/store'
import type { Job } from '../lib/jobs'
import { useFlags } from '../lib/flags'
import { CompanyLogo, FitRing } from './ui'

function Flags({ job, className = '' }: { job: Job; className?: string }) {
  const flags = useFlags(job)
  if (!flags.length) return null
  return (
    <span className={`flex flex-wrap gap-1.5 ${className}`}>
      {flags.map((f) => <span key={f.label} className={`tag tag-${f.tone}`} title={f.why}>{f.label}</span>)}
    </span>
  )
}

/** A feed post: one matched job with the "why" up front, like a LinkedIn update. */
export function JobPost({ r, rank }: { r: Ranked; rank?: number }) {
  const { tracked, track, hide, lastVisit } = useStore()
  const phone = useIsPhone()
  const { job, fit } = r
  const saved = tracked[job.id]
  const isNew = isFresh(job, lastVisit)

  if (phone) return <PhoneJobCard r={r} rank={rank} isNew={isNew} />

  return (
    <article className="card m-flat fade-in overflow-hidden">
      <div className="flex items-start gap-3 p-4 pb-3">
        <CompanyLogo name={job.company} domain={job.domain} size={48} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {rank !== undefined && rank < 3 && <span className="text-[12px] font-medium text-muted-foreground">#{rank + 1} for you</span>}
            {isNew && <span className="tag tag-blue">New</span>}
            <Flags job={job} />
          </div>
          <Link to={`/jobs/${encodeURIComponent(job.id)}`} className="mt-0.5 block text-[16px] leading-snug font-bold tracking-tight hover:text-primary hover:underline">
            {job.title}
          </Link>
          <p className="text-[13.5px] text-soft">{job.company}{job.department ? ` · ${job.department}` : ''}</p>
          <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" />
            <span className="truncate">{job.location}</span>
            {job.postedAt && <span className="shrink-0">· {timeAgo(job.postedAt)}</span>}
          </p>
        </div>
        <FitRing value={fit.overall} size={56} />
      </div>

      <div className="px-4 pb-3">
        {fit.reasons[0] && <p className="mb-2 text-[13.5px] text-soft">{fit.reasons[0]}.</p>}
        <div className="flex flex-wrap gap-1.5">
          {fit.matched.slice(0, 5).map((s) => (
            <span key={s} className="tag tag-green">{s}</span>
          ))}
          {fit.missing.slice(0, 3).map((s) => (
            <span key={s} className="tag tag-neutral" title="Mentioned in the job post, not found in your resume">{s}</span>
          ))}
        </div>
      </div>

      <div className="flex items-center border-t border-border px-2 py-1 max-md:py-1.5">
        <button type="button" onClick={() => track(job, saved ? null : 'Saved', fit.overall)} className={`btn btn-ghost btn-sm ${saved ? '!text-primary' : ''}`} aria-pressed={!!saved}>
          {saved ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />}
          {saved ? saved.stage : 'Save'}
        </button>
        <button type="button" onClick={() => hide(job.id)} className="btn btn-ghost btn-sm">
          <EyeOff className="size-4" />Not for me
        </button>
        <Link to={`/jobs/${encodeURIComponent(job.id)}`} className="btn btn-outline btn-sm ml-auto">Why it fits</Link>
      </div>
    </article>
  )
}

const FIT_TAG = { green: 'tag-green', amber: 'tag-amber', neutral: 'tag-neutral' } as const

/**
 * Phone job card, laid out like the big job apps: the whole card opens the job, X dismisses it,
 * and the footer carries the fit, when it was posted and a bookmark.
 */
export function PhoneJobCard({ r, rank, isNew }: { r: Ranked; rank?: number; isNew?: boolean }) {
  const { tracked, track, hide } = useStore()
  const { job, fit } = r
  const saved = tracked[job.id]
  const to = `/jobs/${encodeURIComponent(job.id)}`
  const total = fit.matched.length + fit.missing.length

  return (
    <article className="card m-flat fade-in relative">
      <Link to={to} className="press block p-4 pr-12">
        <div className="flex items-start gap-3">
          <CompanyLogo name={job.company} domain={job.domain} size={44} />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-[16px] leading-snug font-semibold tracking-[-0.01em]">{job.title}</p>
            <p className="truncate text-[14px] text-soft">{job.company}</p>
            <p className="truncate text-[14px] text-muted-foreground">{job.location}{job.remote && !/remote/i.test(job.location) ? ' · Remote' : ''}</p>
          </div>
        </div>
        {/* One line, like LinkedIn's "3 of 7 skills match", instead of a wrapping row of chips. */}
        {fit.matched.length > 0 && (
          <p className="mt-2.5 flex items-center gap-1.5 text-[13px] text-soft">
            <CircleCheck className="size-4 shrink-0 text-[var(--tag-green-text)]" />
            <span className="min-w-0 truncate"><b className="font-semibold text-foreground">{fit.matched.length} of {total} skills</b> match · {fit.matched.slice(0, 3).join(', ')}</span>
          </p>
        )}
        <Flags job={job} className="mt-2.5" />
      </Link>

      <div className="flex items-center gap-2 border-t border-border py-1 pr-1 pl-4">
        <span className={`tag ${FIT_TAG[fitTone(fit.overall)]}`}>{fit.overall}% fit</span>
        <span className="min-w-0 truncate text-[12px] text-muted-foreground">
          {isNew ? <b className="font-semibold text-primary">New</b> : rank !== undefined && rank < 3 ? `#${rank + 1} for you` : null}
          {(isNew || (rank !== undefined && rank < 3)) && job.postedAt ? ' · ' : ''}
          {job.postedAt && timeAgo(job.postedAt)}
        </span>
        <button
          type="button"
          onClick={() => track(job, saved ? null : 'Saved', fit.overall)}
          aria-pressed={!!saved}
          aria-label={saved ? `Saved (${saved.stage}). Remove from My jobs` : 'Save job'}
          className={`ml-auto grid size-11 shrink-0 place-items-center rounded-full active:bg-muted ${saved ? 'text-primary' : 'text-muted-foreground'}`}
        >
          {saved ? <BookmarkCheck className="size-[22px]" /> : <Bookmark className="size-[22px]" />}
        </button>
      </div>

      <button type="button" onClick={() => hide(job.id)} aria-label={`Not for me: hide ${job.title}`} className="absolute top-1.5 right-1.5 grid size-11 place-items-center rounded-full text-muted-foreground active:bg-muted">
        <X className="size-5" />
      </button>
    </article>
  )
}

/** A row in the Jobs split view. */
export function JobRow({ r, active, onSelect }: { r: Ranked; active: boolean; onSelect: () => void }) {
  const { tracked } = useStore()
  const { job, fit } = r
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active}
      className={`flex w-full items-start gap-3 border-b border-border px-4 py-3.5 text-left transition-colors ${active ? 'bg-primary-soft shadow-[inset_3px_0_0_var(--primary)]' : 'hover:bg-card-hover'}`}
    >
      <CompanyLogo name={job.company} domain={job.domain} size={40} />
      <div className="min-w-0 flex-1">
        <p className={`text-[16px] leading-snug font-semibold tracking-[-0.01em] ${active ? 'text-primary' : ''}`}>{job.title}</p>
        <p className="truncate text-[14px] text-soft">{job.company}</p>
        <p className="truncate text-[14px] text-muted-foreground">{job.location}</p>
        <p className="mt-1 flex items-center gap-2 text-[12px] text-muted-foreground">
          {tracked[job.id] && <span className="font-semibold text-primary">{tracked[job.id].stage}</span>}
          {job.postedAt && <span>{timeAgo(job.postedAt)}</span>}
          {fit.matched.length > 0 && <span>· {fit.matched.length} skills match</span>}
        </p>
        <Flags job={job} className="mt-1.5" />
      </div>
      <FitRing value={fit.overall} size={42} stroke={4} />
    </button>
  )
}
