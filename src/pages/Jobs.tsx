import { ArrowLeft, Briefcase, Calendar, Clock, FitIcon, LevelIcon, Loader2, MapPin, Search, Share2, X } from '../components/icons'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { JobRow, PhoneJobCard } from '../components/JobCard'
import { Select as KebsSelect } from '../components/Dropdown'
import { RoleChip } from '../components/RoleSwitch'
import { forRole, useRoleView } from '../lib/roles'
import { DetailSkeleton, FeedSkeleton, RowsSkeleton } from '../components/Skeletons'
import { JobDetail, useDescription } from '../components/JobDetail'
import { ApplyKit } from '../components/ApplyKit'
import type { Job } from '../lib/jobs'
import type { Fit } from '../lib/match'
import { Bone } from '../components/Skeletons'
import { Empty } from '../components/ui'
import { ageDays, contextFor, inRegions, isFresh, MAX_AGE_DAYS, scoreJob, type Ranked } from '../lib/match'
import { norm } from '../lib/skills'
import { useStore } from '../lib/store'
import { CITY_LABELS, inCity, setCity, useCity } from '../lib/city'
import { EXP_LABELS, inYears, setExp, useExp } from '../lib/experience'
import { useIsPhone, useMedia } from '../lib/useMedia'

const POSTED = { any: 'Any time', '1': 'Past 24 hours', '7': 'Past week', '30': 'Past month' } as const
const LEVELS = { any: 'Any level', entry: 'Intern / Entry', mid: 'Mid', senior: 'Senior+' } as const
const PAGE = 40

export function Jobs() {
  const { ranked, jobs, loading, profile, lastVisit } = useStore()
  const [params, setParams] = useSearchParams()
  const { id } = useParams()
  const nav = useNavigate()
  const q = params.get('q') || ''
  const [query, setQuery] = useState(q)
  const [minFit, setMinFit] = useState(0)
  const [remote, setRemote] = useState(false)
  const [posted, setPosted] = useState<keyof typeof POSTED>('any')
  const [level, setLevel] = useState('any') // one or more LEVELS keys, comma-separated
  const [everywhere, setEverywhere] = useState(false)
  const [otherRoles, setOtherRoles] = useState(false)
  const city = useCity()
  const exp = useExp()
  const roleView = useRoleView()
  const [shown, setShown] = useState(PAGE)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => setQuery(q), [q])

  // Searching "everywhere" ignores your region preferences.
  const base: Ranked[] = useMemo(() => {
    if (!everywhere || !profile) return ranked
    const ctx = contextFor(profile)
    return jobs.filter((j) => !inRegions(j, profile.regions) && ageDays(j) <= MAX_AGE_DAYS).map((job) => ({ job, fit: scoreJob(job, ctx) })).concat(ranked).sort((a, b) => b.fit.overall - a.fit.overall)
  }, [everywhere, ranked, jobs, profile])

  // Jobs for your roles: all of them, or the one picked in the role chip.
  const yours = useMemo(() => new Set(profile ? forRole(base, profile, roleView).map((r) => r.job.id) : []), [base, profile, roleView])

  const list = useMemo(() => {
    const words = norm(q).split(' ').filter(Boolean)
    const now = Date.now()
    return base.filter(({ job, fit }) => {
      if (fit.overall < minFit) return false
      // Only your kind of role, unless you ask for others or search for something specific.
      if (!otherRoles && !words.length && !yours.has(job.id)) return false
      if (remote && !job.remote) return false
      if (!inCity(job, city)) return false
      if (exp !== 'any' && !inYears(job, exp)) return false
      if (posted !== 'any') {
        const d = job.postedAt || job.firstSeen
        if (now - +new Date(d) > +posted * 86400000) return false
      }
      if (level !== 'any' && !level.split(',').some((l) => (l === 'entry' ? ['Intern', 'Entry'].includes(job.seniority) || (job.expMin ?? 9) <= 2 : l === 'mid' ? job.seniority === 'Mid' : l === 'senior' ? ['Senior', 'Lead', 'Manager'].includes(job.seniority) : true))) return false
      if (words.length) {
        const hay = norm(`${job.title} ${job.company} ${job.location} ${job.department || ''} ${job.skills.join(' ')}`)
        if (!words.every((w) => hay.includes(w))) return false
      }
      return true
    })
  }, [base, q, minFit, remote, posted, level, otherRoles, city, exp, yours])

  useEffect(() => { setShown(PAGE); listRef.current?.scrollTo({ top: 0 }) }, [q, minFit, remote, posted, level, everywhere, otherRoles, city, exp, roleView])

  const selectedId = id ? decodeURIComponent(id) : list[0]?.job.id
  const selected = useMemo(() => {
    const inList = list.find((r) => r.job.id === selectedId) || base.find((r) => r.job.id === selectedId)
    if (inList || !selectedId || !profile) return inList
    const job = jobs.find((j) => j.id === selectedId)
    return job ? { job, fit: scoreJob(job, contextFor(profile)) } : undefined
  }, [list, base, selectedId, jobs, profile])

  const filtersOn = minFit > 0 || remote || posted !== 'any' || level !== 'any' || !!q || everywhere || city !== 'any' || exp !== 'any'

  const narrow = useMedia('(max-width: 899px)')
  const phone = useIsPhone()
  const resetFilters = () => { setMinFit(0); setRemote(false); setPosted('any'); setLevel('any'); setEverywhere(false); setCity('any'); setExp('any'); setParams({}) }

  // Narrow screens: a selected job opens as a full-screen sheet over the app, like a native detail view.
  if (id && narrow) {
    return (
      <div className="sheet-in fixed inset-0 z-50 flex flex-col bg-card md:static md:mx-auto md:mt-4 md:max-w-[760px] md:rounded-xl md:shadow-card">
        <div className="flex h-[52px] shrink-0 items-center gap-1 border-b border-border bg-card/90 px-1 pt-[var(--sat)] backdrop-blur-xl" style={{ boxSizing: 'content-box' }}>
          <button type="button" className="grid size-11 place-items-center rounded-full active:bg-muted" onClick={() => (history.length > 1 ? nav(-1) : nav('/jobs'))} aria-label="Back">
            <ArrowLeft className="size-5" />
          </button>
          <p className="min-w-0 flex-1 truncate text-[15px] font-semibold">{selected?.job.company}</p>
          {selected && 'share' in navigator && (
            <button
              type="button"
              className="grid size-11 place-items-center rounded-full text-muted-foreground active:bg-muted"
              aria-label="Share this job"
              onClick={() => navigator.share({ title: `${selected.job.title} at ${selected.job.company}`, url: selected.job.url }).catch(() => {})}
            >
              <Share2 className="size-5" />
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {selected ? <JobDetail key={selected.job.id} job={selected.job} fit={selected.fit} phone /> : loading ? <DetailSkeleton /> : <Empty icon={<Briefcase className="size-5" />} title="This role is no longer listed" />}
        </div>
      </div>
    )
  }

  const filters = (
    <>
      <RoleChip />
      <Select multiple label="City" value={city} onChange={setCity} options={CITY_LABELS} />
      <Select multiple label="Experience" value={exp} onChange={setExp} options={EXP_LABELS} />
      <Select label="Fit" value={String(minFit)} onChange={(v) => setMinFit(+v)} options={{ '0': 'Any fit', '55': '55%+ fit', '65': '65%+ fit', '75': '75%+ fit', '85': '85%+ fit' }} />
      <Select multiple label="Level" value={level} onChange={setLevel} options={LEVELS} />
      <Select label="Posted" value={posted} onChange={(v) => setPosted(v as keyof typeof POSTED)} options={POSTED} />
      <button type="button" aria-pressed={remote} onClick={() => setRemote((r) => !r)} className={chip(remote)}>Remote</button>
      <button type="button" aria-pressed={otherRoles} onClick={() => setOtherRoles((r) => !r)} className={chip(otherRoles)} title="Also show jobs outside your role">Other roles</button>
      {profile && !profile.regions.includes('Anywhere') && (
        <button type="button" aria-pressed={everywhere} onClick={() => setEverywhere((r) => !r)} className={chip(everywhere)} title="Include roles outside your preferred regions">Worldwide</button>
      )}
      {filtersOn && (
        <button type="button" className="btn btn-ghost btn-sm shrink-0" onClick={resetFilters}>
          <X className="size-3.5" />Reset
        </button>
      )}
    </>
  )

  const heading = (
    <div className="sticky top-0 z-[1] border-b border-border bg-card px-4 py-3 max-md:static">
      <p className="text-[15px] font-bold">{q ? `“${q}”` : `Top matches for ${profile?.targetRole || 'you'}`}</p>
      <p className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
        {!jobs.length && loading ? 'Finding roles for you…' : `${list.length.toLocaleString('en-IN')} results, ranked by fit`}
        {loading && <><Loader2 className="size-3 animate-spin" />updating</>}
      </p>
    </div>
  )

  const rows = (
    <>
      {!jobs.length && loading && <RowsSkeleton />}
      {jobs.length > 0 && !list.length && <Empty art="search" icon={<Search className="size-5" />} title="No roles match these filters" body="Loosen a filter or try a broader search." action={<button type="button" className="btn btn-outline btn-sm" onClick={resetFilters}>Clear filters</button>} />}
      {list.slice(0, shown).map((r) => (
        <JobRow
          key={r.job.id}
          r={r}
          active={!narrow && r.job.id === selected?.job.id}
          onSelect={() => nav(`/jobs/${encodeURIComponent(r.job.id)}${q ? `?q=${encodeURIComponent(q)}` : ''}`, { replace: !narrow })}
        />
      ))}
      {shown < list.length && (
        <div className="p-3">
          <button type="button" className="btn btn-outline btn-sm w-full" onClick={() => setShown((s) => s + PAGE)}>Show more</button>
        </div>
      )}
    </>
  )

  // Phone list: the page scrolls, filters are one swipeable row that sticks under the header.
  if (phone) {
    return (
      <div className="pb-tabbar">
        <div className="m-bar sticky top-[calc(57px+var(--sat))] z-20">
          {q && (
            <div className="flex items-center gap-2 px-4 pt-2.5">
              <span className="tag tag-blue">“{q}”</span>
              <button type="button" className="text-[12.5px] text-muted-foreground" onClick={() => setParams({})}>Clear search</button>
            </div>
          )}
          <div className="m-chips no-scrollbar flex gap-2 overflow-x-auto px-4 pt-1 pb-3">{filters}</div>
        </div>
        <div className="px-4 pt-3 pb-2">
          <p className="text-[17px] font-bold tracking-tight">{q ? `“${q}”` : `Top matches for ${profile?.targetRole || 'you'}`}</p>
          <p className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
            {!jobs.length && loading ? 'Finding roles for you…' : `${list.length.toLocaleString('en-IN')} results, ranked by fit`}
            {loading && <><Loader2 className="size-3 animate-spin" />updating</>}
          </p>
        </div>
        <div className="space-y-3">
          {!jobs.length && loading && <FeedSkeleton />}
          {jobs.length > 0 && !list.length && <div className="card m-flat"><Empty art="search" icon={<Search className="size-5" />} title="No roles match these filters" body="Loosen a filter or try a broader search." action={<button type="button" className="btn btn-outline btn-sm" onClick={resetFilters}>Clear filters</button>} /></div>}
          {list.slice(0, shown).map((r) => <PhoneJobCard key={r.job.id} r={r} isNew={isFresh(r.job, lastVisit)} />)}
          {shown < list.length && <button type="button" className="btn btn-outline mx-3 w-[calc(100%-1.5rem)]" onClick={() => setShown((n) => n + PAGE)}>Show more ({(list.length - shown).toLocaleString('en-IN')} left)</button>}
        </div>
      </div>
    )
  }

  return (
    <div className="pb-tabbar mx-auto max-w-[1180px] px-4 pt-4 xl:max-w-[1440px]">
      {/* Filter bar */}
      <div className="card mb-3 flex flex-wrap items-center gap-2 p-3">
        <form
          className="relative min-w-[200px] flex-1"
          onSubmit={(e) => { e.preventDefault(); setParams(query.trim() ? { q: query.trim() } : {}) }}
          role="search"
        >
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input className="input !pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Title, skill or company" aria-label="Search roles" />
        </form>
        {filters}
      </div>

      <div className="card grid overflow-hidden min-[900px]:grid-cols-[380px_1fr] xl:grid-cols-[360px_minmax(0,1fr)_380px]" style={{ height: 'calc(100dvh - 60px - 32px - 78px)' }}>
        <div ref={listRef} className="scroll-thin min-h-0 overflow-y-auto border-border min-[900px]:border-r">
          {heading}
          {rows}
        </div>
        <div className="scroll-thin hidden min-h-0 overflow-y-auto min-[900px]:block">
          {selected ? (
            <JobDetail key={selected.job.id} job={selected.job} fit={selected.fit} rail />
          ) : loading && !jobs.length ? (
            <DetailSkeleton />
          ) : (
            <Empty art="pick" icon={<Briefcase className="size-5" />} title="Pick a role to see why it fits" />
          )}
        </div>
        {/* Wide screens: resume for this job and people to contact, beside the role. */}
        <aside className="scroll-thin hidden min-h-0 overflow-y-auto border-l border-border bg-background/40 xl:block" aria-label="Get ready to apply">
          {selected ? <ApplyRail key={selected.job.id} job={selected.job} fit={selected.fit} /> : <RailSkeleton />}
        </aside>
      </div>
      <p className="mt-2 text-center text-[12px] text-muted-foreground">
        Roles come straight from company careers pages. <Link to="/profile" className="text-primary hover:underline">Change what you're looking for</Link>
      </p>
    </div>
  )
}

/** KEBS secondary chip (hlm button, secondary, sm); the active state uses the brand tint. */
const chip = (on: boolean) =>
  `m-pill inline-flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[13px] leading-none font-medium transition-[background-color,color,box-shadow] duration-150 ease-power3-out ${on ? 'bg-primary-soft text-primary shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--primary)_45%,transparent)]' : 'bg-secondary text-secondary-foreground shadow-raised hover:bg-muted'}`

const FILTER_ICON: Record<string, ReactNode> = { City: <MapPin />, Experience: <Clock />, Fit: <FitIcon />, Level: <LevelIcon />, Posted: <Calendar /> }

/** KEBS filter dropdown: secondary chip trigger, select menu with the status dot on the choice. */
function Select({ label, value, onChange, options, multiple }: { label: string; value: string; onChange: (v: string) => void; options: Record<string, string>; multiple?: boolean }) {
  const sheet = useIsPhone()
  return (
    <KebsSelect
      variant="chip"
      size="sm"
      className="m-pill"
      short
      sheet={sheet}
      multiple={multiple}
      label={label}
      value={value}
      onChange={onChange}
      icon={FILTER_ICON[label]}
      active={value !== 'any' && value !== '0'}
      // JS lists number-like keys first, so put the "any" choice back on top.
      options={Object.entries(options).sort((a, b) => +(b[0] === 'any') - +(a[0] === 'any')).map(([k, v]) => ({ value: k, label: v }))}
    />
  )
}

function ApplyRail({ job, fit }: { job: Job; fit: Fit }) {
  const { profile } = useStore()
  const { html } = useDescription(job)
  if (!profile) return null
  return <ApplyKit job={job} fit={fit} profile={profile} html={html} variant="rail" />
}

/** Shaped like the apply panel: a heading, the resume card, then contact rows. */
function RailSkeleton() {
  return (
    <div className="p-4" role="status" aria-busy="true">
      <span className="sr-only">Loading</span>
      <Bone className="h-4 w-36" />
      <Bone className="mt-2 h-3 w-52" />
      <div className="mt-4 flex items-center gap-3 rounded-xl border border-border p-3.5">
        <Bone className="size-10 shrink-0 rounded-lg" />
        <div className="flex-1 space-y-1.5"><Bone className="h-3.5 w-32" /><Bone className="h-3 w-full" /><Bone className="h-3 w-3/4" /></div>
      </div>
      <Bone className="mt-5 h-3.5 w-40" />
      <div className="mt-2 divide-y divide-border rounded-xl border border-border">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 p-3.5">
            <Bone className="size-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-1.5"><Bone className="h-3.5" style={{ width: ['70%', '62%', '76%', '58%'][i] }} /><Bone className="h-3 w-11/12" /></div>
          </div>
        ))}
      </div>
    </div>
  )
}
