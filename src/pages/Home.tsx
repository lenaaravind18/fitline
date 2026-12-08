import { Bookmark, CircleCheck, Loader2, Clock, MapPin, Plus, RefreshCw, Sparkles, Send, SlidersHorizontal, TriangleAlert, BellRing } from '../components/icons'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { InstallBanner } from '../components/InstallBanner'
import { JobPost } from '../components/JobCard'
import { FeedSkeleton, NumberBone, SideListSkeleton } from '../components/Skeletons'
import { useNewMatches } from '../components/TopNav'
import { Avatar, Card, CompanyLogo, Cover, Empty, SectionTitle } from '../components/ui'
import { onTrack, timeAgo } from '../lib/match'
import { roleFamilies, SKILL_BY_NAME, type SkillCategory } from '../lib/skills'
import { useStore } from '../lib/store'
import { CITY_OPTIONS, inCity, setCity, useCity } from '../lib/city'
import { EXP_OPTIONS, inYears, setExp, useExp } from '../lib/experience'
import { Select } from '../components/Dropdown'

const FILTERS = ['Best fit', 'New', 'Remote', 'Entry level', 'Senior'] as const
type Filter = (typeof FILTERS)[number]
const PAGE = 15

export function Home() {
  const { profile, ranked, jobs, loading, tracked } = useStore()
  const [filter, setFilter] = useState<Filter>('Best fit')
  const [shown, setShown] = useState(PAGE)
  const newMatches = useNewMatches()
  const city = useCity()
  const exp = useExp()

  const list = useMemo(() => {
    // Every tab shows only roles in your track; other jobs are one search away on the Jobs page.
    const mine = ranked.filter((r) => onTrack(r.fit) && inCity(r.job, city) && (exp === 'any' || inYears(r.job, exp)))
    switch (filter) {
      case 'New': return mine.filter((r) => Date.now() - +new Date(r.job.firstSeen) < 7 * 86400000 || (r.job.postedAt && Date.now() - +new Date(r.job.postedAt) < 7 * 86400000))
      case 'Remote': return mine.filter((r) => r.job.remote)
      case 'Entry level': return mine.filter((r) => ['Intern', 'Entry'].includes(r.job.seniority) || (r.job.expMin ?? 9) <= 2)
      case 'Senior': return mine.filter((r) => ['Senior', 'Lead', 'Manager'].includes(r.job.seniority))
      default: return mine
    }
  }, [ranked, filter, city, exp])

  if (!profile) return null
  const strong = ranked.filter((r) => r.fit.overall >= profile.minFit).length
  const t = Object.values(tracked)

  return (
    <div className="pb-tabbar mx-auto grid max-w-[1180px] gap-5 pt-0 md:grid-cols-[230px_1fr] md:px-4 md:pt-5 lg:grid-cols-[230px_1fr_300px]">
      {/* Left: profile */}
      <aside className="hidden space-y-3 md:sticky md:top-[80px] md:block md:self-start">
        <Card className="overflow-hidden">
          <Cover height={72} />
          <div className="relative -mt-10 px-4 pb-4">
            <Avatar name={profile.name} size={68} className="ring-4 ring-[var(--card)]" />
            <Link to="/profile" className="mt-2 block text-[16px] leading-tight font-bold hover:underline">{profile.name}</Link>
            <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">{profile.headline || 'Add the role you want'}</p>
          </div>
          <div className="border-t border-border py-2 text-[12.5px]">
            <StatRow label={`Matches at ${profile.minFit}%+`} value={strong} to="/jobs" />
            <StatRow label="Saved" value={t.filter((x) => x.stage === 'Saved').length} to="/tracker" />
            <StatRow label="Applied" value={t.filter((x) => x.stage !== 'Saved').length} to="/tracker" />
          </div>
          <Link to="/profile" className="flex items-center gap-2 border-t border-border px-4 py-3 text-[12.5px] font-semibold hover:bg-card-hover">
            <SlidersHorizontal className="size-4 text-muted-foreground" />Edit skills and preferences
          </Link>
        </Card>

        <Card className="hidden p-4 md:block">
          <p className="mb-2 text-[12px] font-semibold text-muted-foreground">Your top skills</p>
          <div className="flex flex-wrap gap-1.5">
            {profile.skills.slice(0, 12).map((s) => <span key={s} className="tag tag-neutral">{s}</span>)}
          </div>
        </Card>
      </aside>

      {/* Center: feed */}
      <main className="min-w-0 space-y-3">
        <InstallBanner />
        <PhoneSummary strong={strong} saved={t.filter((x) => x.stage === 'Saved').length} applied={t.filter((x) => x.stage !== 'Saved').length} />
        <Card className="m-bar sticky top-[calc(57px+env(safe-area-inset-top))] z-20 p-3 max-md:py-2 md:static md:p-4">
          <div className="hidden items-center gap-3 md:flex">
            <Avatar name={profile.name} size={44} />
            <Link to="/scout" className="flex h-11 flex-1 items-center gap-2 rounded-full px-4 text-[13.5px] text-muted-foreground shadow-[inset_0_0_0_1px_var(--input)] hover:bg-muted">
              <Sparkles className="size-4 text-primary" />Ask Scout to find roles, apply or follow up…
            </Link>
          </div>
          <div className="no-scrollbar -mx-3 flex gap-1.5 overflow-x-auto px-3 md:mx-0 md:mt-3 md:px-0 md:pb-0.5" role="tablist" aria-label="Filter matches">
            {FILTERS.map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => { setFilter(f); setShown(PAGE) }} className={`btn btn-sm m-pill shrink-0 ${filter === f ? 'bg-[var(--tag-green-bg)] text-[var(--tag-green-text)] shadow-[inset_0_0_0_1px_var(--tag-green-border)]' : 'btn-outline'}`}>
                {f}
              </button>
            ))}
            <span className="mx-0.5 w-px shrink-0 self-stretch bg-border max-md:my-2" aria-hidden="true" />
            <Select variant="chip" size="sm" className="m-pill" label="City" value={city} onChange={(v) => { setCity(v); setShown(PAGE) }} options={CITY_OPTIONS} active={city !== 'any'} icon={<MapPin />} align="end" />
            <Select variant="chip" size="sm" className="m-pill" label="Experience" value={exp} onChange={(v) => { setExp(v); setShown(PAGE) }} options={EXP_OPTIONS} active={exp !== 'any'} icon={<Clock />} align="end" />
          </div>
        </Card>

        {newMatches.length > 0 && filter === 'Best fit' && (
          <Link to="/alerts" className="card m-flat press flex items-center gap-3 p-3.5 hover:bg-card-hover">
            <span className="grid size-9 place-items-center rounded-full bg-primary-soft text-primary"><BellRing className="size-[18px]" /></span>
            <span className="flex-1 text-[13.5px]"><b>{newMatches.length} new role{newMatches.length === 1 ? '' : 's'}</b> at {profile.minFit}%+ fit since your last visit</span>
            <span className="text-[13px] font-semibold text-primary">See them</span>
          </Link>
        )}

        <div className="flex items-center gap-3 px-4 text-[12px] text-muted-foreground md:px-1">
          <span className="h-px flex-1 bg-border" />
          Sort by: <b className="text-foreground">{filter === 'New' ? 'Fit, new this week' : 'Fit'}</b>
          {loading && <span className="flex items-center gap-1"><Loader2 className="size-3 animate-spin" />Updating</span>}
        </div>

        {!jobs.length && loading && <FeedSkeleton />}

        {jobs.length > 0 && list.length === 0 && (
          <Card className="m-flat"><Empty icon={<SlidersHorizontal className="size-5" />} title="No roles in this view" body="Try another filter, or widen where you want to work in your profile." action={<Link to="/profile" className="btn btn-outline btn-sm">Edit preferences</Link>} /></Card>
        )}

        {list.slice(0, shown).map((r, i) => <JobPost key={r.job.id} r={r} rank={filter === 'Best fit' ? i : undefined} />)}

        {shown < list.length && (
          <button type="button" className="btn btn-outline mx-4 w-[calc(100%-2rem)] md:mx-0 md:w-full" onClick={() => setShown((s) => s + PAGE)}>
            Show more matches ({(list.length - shown).toLocaleString('en-IN')} left)
          </button>
        )}
      </main>

      {/* Right: insights */}
      <aside className="hidden space-y-3 lg:sticky lg:top-[80px] lg:block lg:self-start">
        {!jobs.length && loading ? (
          <>
            <SideListSkeleton variant="skills" />
            <SideListSkeleton variant="companies" />
          </>
        ) : (
          <>
            <SkillGaps />
            <TopCompanies />
          </>
        )}
        <FeedStatus />
      </aside>
    </div>
  )
}

/** Phone only: the profile rail is hidden, so its numbers sit in one strip above the feed. */
function PhoneSummary({ strong, saved, applied }: { strong: number; saved: number; applied: number }) {
  const { profile } = useStore()
  if (!profile) return null
  return (
    <div className="px-4 pt-4 md:hidden">
      <p className="text-[13px] font-semibold text-muted-foreground">{greeting()}</p>
      <h1 className="truncate text-[26px] leading-tight font-bold tracking-[-0.03em]">{profile.name.split(' ')[0]}</h1>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Mini n={strong} label="Matches" to="/jobs" />
        <Mini n={saved} label="Saved" to="/tracker" />
        <Mini n={applied} label="Applied" to="/tracker" />
      </div>
    </div>
  )
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function Mini({ n, label, to }: { n: number; label: string; to: string }) {
  const { jobs, loading } = useStore()
  return (
    <Link to={to} className="card press px-3 py-2.5 !rounded-2xl">
      <p className="font-mono text-[20px] leading-tight font-semibold tabular-nums">{!jobs.length && loading && label === 'Matches' ? <NumberBone className="h-[22px] w-9" /> : n}</p>
      <p className="text-[12px] font-semibold text-muted-foreground">{label}</p>
    </Link>
  )
}

function StatRow({ label, value, to }: { label: string; value: number; to: string }) {
  const { jobs, loading } = useStore()
  const pending = !jobs.length && loading && label.startsWith('Matches')
  return (
    <Link to={to} className="flex items-center justify-between px-4 py-1.5 hover:bg-card-hover">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono font-semibold text-primary tabular-nums">{pending ? <NumberBone className="h-3.5 w-7" /> : value.toLocaleString('en-IN')}</span>
    </Link>
  )
}

// Which skill groups matter for each kind of role. Families not listed here keep every group.
const FAMILY_SKILLS: Record<string, SkillCategory[]> = {
  Design: ['Design', 'Frontend'],
  Product: ['Product & Business', 'Data', 'Design', 'AI/ML'],
  'Software Engineering': ['Languages', 'Frontend', 'Backend', 'Cloud & DevOps', 'Data', 'Testing', 'Mobile', 'AI/ML', 'Security'],
  'Data & Analytics': ['Data', 'Languages', 'AI/ML', 'Cloud & DevOps'],
  'Data Engineering': ['Data', 'Languages', 'Cloud & DevOps', 'Backend'],
  'ML & AI': ['AI/ML', 'Data', 'Languages', 'Cloud & DevOps'],
  'DevOps & Cloud': ['Cloud & DevOps', 'Languages', 'Security', 'Backend'],
  Mobile: ['Mobile', 'Languages', 'Frontend', 'Testing'],
  'QA & Testing': ['Testing', 'Languages', 'Frontend', 'Backend'],
  Security: ['Security', 'Cloud & DevOps', 'Languages'],
  'SAP & ERP': ['Enterprise', 'Data'],
}

/** Skills that roles like yours ask for and your resume doesn't show. Only counts jobs in your own track. */
function SkillGaps() {
  const { ranked, profile, setProfile } = useStore()
  const role = profile?.targetRole || profile?.headline || ''
  const gaps = useMemo(() => {
    const fams = roleFamilies(role)
    const cats = new Set(fams.flatMap((f) => FAMILY_SKILLS[f] || []))
    const sameTrack = ranked.filter((r) => !fams.length || r.job.families.some((f) => fams.includes(f))).slice(0, 80)
    const counts = new Map<string, number>()
    for (const r of sameTrack) {
      for (const s of r.fit.missing) {
        const cat = SKILL_BY_NAME.get(s)?.category
        if (cats.size && cat && !cats.has(cat)) continue
        counts.set(s, (counts.get(s) || 0) + 1)
      }
    }
    return { total: sameTrack.length, list: [...counts.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 6) }
  }, [ranked, role])
  if (!profile || !gaps.list.length) return null
  return (
    <Card className="p-4">
      <SectionTitle>Skills that lift your matches</SectionTitle>
      <p className="-mt-2 mb-3 text-[12.5px] leading-snug text-muted-foreground">
        Asked for in <span className="font-semibold text-foreground">{role}</span> roles and missing from your resume.
      </p>
      <ul className="space-y-2.5">
        {gaps.list.map(([s, n]) => (
          <li key={s} className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold">{s}</p>
              <p className="text-[12px] text-muted-foreground">In {n} of {gaps.total} {role} roles</p>
            </div>
            <button type="button" className="btn btn-outline btn-sm !h-7 !px-2.5 !text-[12px]" onClick={() => setProfile({ ...profile, skills: [...profile.skills, s] })} title={`I already know ${s}`}>
              <Plus className="size-3.5" />I have it
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function TopCompanies() {
  const { ranked, profile } = useStore()
  const top = useMemo(() => {
    const m = new Map<string, { n: number; domain?: string; best: number }>()
    for (const r of ranked) {
      if (!profile || r.fit.overall < profile.minFit) continue
      const c = m.get(r.job.company) || { n: 0, domain: r.job.domain, best: 0 }
      c.n++
      c.best = Math.max(c.best, r.fit.overall)
      m.set(r.job.company, c)
    }
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 5)
  }, [ranked, profile])
  if (!top.length) return null
  return (
    <Card className="p-4">
      <SectionTitle>Hiring for people like you</SectionTitle>
      <ul className="space-y-3">
        {top.map(([name, c]) => (
          <li key={name}>
            <Link to={`/jobs?q=${encodeURIComponent(name)}`} className="flex items-center gap-2.5 hover:opacity-90">
              <CompanyLogo name={name} domain={c.domain} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold">{name}</p>
                <p className="text-[12px] text-muted-foreground">{c.n} matching role{c.n === 1 ? '' : 's'} · best {c.best}%</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function FeedStatus() {
  const { feed, loading, refresh, fetchedAt, jobs } = useStore()
  const ok = feed.filter((f) => f.state === 'ok').length
  const failed = feed.filter((f) => f.state === 'error')
  return (
    <Card className="p-4">
      <SectionTitle action={<button type="button" onClick={refresh} disabled={loading} className="btn btn-ghost btn-sm !h-7 !px-2" aria-label="Refresh jobs"><RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} /></button>}>
        Live feed
      </SectionTitle>
      <p className="text-[13px] text-soft"><b className="font-mono text-foreground">{jobs.length.toLocaleString('en-IN')}</b> roles from {ok} sources</p>
      <p className="mt-0.5 text-[12px] text-muted-foreground">{loading ? 'Checking careers pages…' : fetchedAt ? `Updated ${timeAgo(new Date(fetchedAt).toISOString())}` : ''}</p>
      <div className="mt-3 flex items-center gap-3 text-[12px] text-muted-foreground">
        <span className="flex items-center gap-1"><CircleCheck className="size-3.5 text-success" />Careers pages · Workday · IBM</span>
      </div>
      {failed.length > 0 && !loading && (
        <p className="mt-2 flex items-start gap-1 text-[12px] text-muted-foreground"><TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" />{failed.map((f) => f.board.company).join(', ')} didn't respond this time.</p>
      )}
      <div className="mt-3 flex gap-3 border-t border-border pt-3 text-[12px] text-muted-foreground">
        <span className="flex items-center gap-1"><Bookmark className="size-3.5" />Free</span>
        <span className="flex items-center gap-1"><Send className="size-3.5" />Apply inside Fitwise</span>
      </div>
    </Card>
  )
}
