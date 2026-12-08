import { BellRing } from '../components/icons'
import { Link } from 'react-router-dom'
import { JobPost } from '../components/JobCard'
import { FeedSkeleton, NumberBone } from '../components/Skeletons'
import { useNewMatches } from '../components/TopNav'
import { Card, Empty } from '../components/ui'
import { useStore } from '../lib/store'

export function Alerts() {
  const { profile, ranked, jobs, loading } = useStore()
  const fresh = useNewMatches()
  if (!profile) return null
  const pending = !jobs.length && loading
  const thisWeek = ranked.filter((r) => r.fit.overall >= profile.minFit && Date.now() - +new Date(r.job.postedAt || r.job.firstSeen) < 7 * 86400000)

  return (
    <div className="pb-tabbar mx-auto max-w-[720px] space-y-2 pt-0 md:space-y-3 md:px-4 md:pt-5">
      <Card className="m-flat p-5">
        <p className="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground"><BellRing className="size-4" />Your saved search</p>
        <h1 className="mt-1 text-[20px] font-bold tracking-tight">{profile.targetRole || 'Your roles'} · {profile.regions.join(' + ')} · min fit {profile.minFit}%</h1>
        <p className="mt-1 text-[13.5px] text-soft">
          {pending ? <NumberBone className="h-3.5 w-5" /> : <b>{fresh.length}</b>} new since your last visit · {pending ? <NumberBone className="h-3.5 w-5" /> : <b>{thisWeek.length}</b>} posted this week
        </p>
        <p className="mt-3 text-[12.5px] text-muted-foreground">New matches show up here and as a badge on Alerts each time you open nxtrole. <Link to="/profile" className="text-primary hover:underline">Change the search</Link></p>
      </Card>

      {fresh.length > 0 && <h2 className="px-4 pt-2 text-[13px] font-semibold text-muted-foreground md:px-1">New since your last visit</h2>}
      {fresh.slice(0, 30).map((r) => <JobPost key={r.job.id} r={r} />)}

      {thisWeek.length > 0 && <h2 className="px-4 pt-2 text-[13px] font-semibold text-muted-foreground md:px-1">Posted this week at {profile.minFit}%+ fit</h2>}
      {thisWeek.filter((r) => !fresh.includes(r)).slice(0, 30).map((r) => <JobPost key={r.job.id} r={r} />)}

      {pending && <FeedSkeleton count={2} />}

      {!pending && !fresh.length && !thisWeek.length && (
        <Card className="m-flat"><Empty art="alerts" icon={<BellRing className="size-5" />} title="No new matches yet" body="When a role at or above your minimum fit goes live, it shows up here." action={<Link to="/profile" className="btn btn-outline btn-sm">Lower the minimum fit</Link>} /></Card>
      )}
    </div>
  )
}
