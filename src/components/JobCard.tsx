import { Bookmark, BookmarkCheck, EyeOff, MapPin } from './icons'
import { Link } from 'react-router-dom'
import type { Ranked } from '../lib/match'
import { timeAgo } from '../lib/match'
import { useStore } from '../lib/store'
import { CompanyLogo, FitRing } from './ui'

/** A feed post: one matched job with the "why" up front, like a LinkedIn update. */
export function JobPost({ r, rank }: { r: Ranked; rank?: number }) {
  const { tracked, track, hide, lastVisit } = useStore()
  const { job, fit } = r
  const saved = tracked[job.id]
  const isNew = +new Date(job.firstSeen) > lastVisit

  return (
    <article className="card m-flat fade-in overflow-hidden">
      <div className="flex items-start gap-3 p-4 pb-3">
        <CompanyLogo name={job.company} domain={job.domain} size={48} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {rank !== undefined && rank < 3 && <span className="text-[12px] font-medium text-muted-foreground">#{rank + 1} for you</span>}
            {isNew && <span className="tag tag-blue">New</span>}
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
        <p className={`text-[14.5px] leading-snug font-semibold ${active ? 'text-primary' : ''}`}>{job.title}</p>
        <p className="truncate text-[13px] text-soft">{job.company}</p>
        <p className="truncate text-[12.5px] text-muted-foreground">{job.location}</p>
        <p className="mt-1 flex items-center gap-2 text-[12px] text-muted-foreground">
          {tracked[job.id] && <span className="font-semibold text-primary">{tracked[job.id].stage}</span>}
          {job.postedAt && <span>{timeAgo(job.postedAt)}</span>}
          {fit.matched.length > 0 && <span>· {fit.matched.length} skills match</span>}
        </p>
      </div>
      <FitRing value={fit.overall} size={42} stroke={4} />
    </button>
  )
}
