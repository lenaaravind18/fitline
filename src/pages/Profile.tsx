import { ArrowLeft, Check, Edit, FileUp } from '../components/icons'
import { AvatarPicker } from '../components/AvatarPicker'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ProfileEditor } from '../components/ProfileEditor'
import { Avatar, Card, Cover } from '../components/ui'
import type { Profile as P } from '../lib/parse'
import { useStore } from '../lib/store'

export function Profile() {
  const { profile, setProfile, ranked } = useStore()
  const [draft, setDraft] = useState<P | null>(profile)
  const [saved, setSaved] = useState(false)
  const [picking, setPicking] = useState(false)
  const nav = useNavigate()
  useEffect(() => setDraft(profile), [profile])
  // "Saved" shows for a moment, then the bar goes away.
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(false), 1800); return () => clearTimeout(t) }, [saved])
  if (!profile || !draft) return null
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile)

  return (
    <div className="mx-auto max-w-[760px] space-y-3 pt-0 pb-[calc(120px+var(--sab))] md:px-4 md:pt-5 md:pb-10">
      {/* Phone: a sub-screen with a back bar, not a tab */}
      <div className="sticky top-0 z-20 flex items-center gap-1 border-b border-border bg-background/85 px-2 pt-[calc(6px+var(--sat))] pb-1.5 backdrop-blur-xl md:hidden">
        <button type="button" className="btn btn-ghost btn-sm !px-2" onClick={() => (history.length > 1 ? nav(-1) : nav('/'))} aria-label="Back"><ArrowLeft className="size-5" /></button>
        <p className="text-[16px] font-bold">Your profile</p>
      </div>
      <Card className="m-flat overflow-hidden">
        <Cover height={120}>
          <button type="button" onClick={() => setPicking(true)} className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-card/80 text-foreground shadow-raised backdrop-blur transition-colors hover:bg-card" aria-label="Change photo and cover" title="Change cover"><Edit className="size-4" /></button>
        </Cover>
        <div className="relative -mt-12 flex flex-wrap items-end gap-x-4 gap-y-3 px-5 pb-5">
          <button type="button" onClick={() => setPicking(true)} className="press group relative shrink-0 rounded-full" aria-label="Change photo" title="Change photo">
            <Avatar name={draft.name} size={96} className="ring-4 ring-[var(--card)]" />
            <span className="absolute right-0 bottom-0 grid size-8 place-items-center rounded-full border-[3px] border-card bg-secondary text-secondary-foreground shadow-raised transition-colors group-hover:bg-muted"><Edit className="size-4" /></span>
          </button>
          {picking && <AvatarPicker name={draft.name} onClose={() => setPicking(false)} />}
          <div className="order-last min-w-0 basis-full pb-1 sm:order-none sm:basis-0 sm:flex-1">
            <h1 className="text-[22px] leading-tight font-bold">{draft.name}</h1>
            <p className="text-[13.5px] text-soft">{draft.headline}</p>
            <p className="text-[12.5px] text-muted-foreground">{draft.fileName ? `From ${draft.fileName}` : ''}{draft.fileName ? ' · ' : ''}{ranked.filter((r) => r.fit.overall >= draft.minFit).length} roles at {draft.minFit}%+ fit</p>
          </div>
          <Link to="/welcome" className="btn btn-outline btn-sm ml-auto sm:ml-0"><FileUp className="size-4" />Upload a new resume</Link>
        </div>
      </Card>

      {draft.experience.length > 0 && (
        <Card className="m-flat p-5">
          <h2 className="mb-3 text-[16px] font-bold">Experience</h2>
          <ul className="space-y-3">
            {draft.experience.map((e, i) => (
              <li key={i} className="flex gap-3">
                <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
                <div>
                  <p className="text-[14px] font-semibold">{e.title}</p>
                  <p className="text-[12.5px] text-muted-foreground">{[e.company, e.from && `${e.from}–${e.to || ''}`].filter(Boolean).join(' · ')}</p>
                </div>
              </li>
            ))}
          </ul>
          {draft.education.length > 0 && (
            <>
              <h3 className="mt-5 mb-2 text-[14px] font-bold">Education</h3>
              <ul className="space-y-1 text-[13px] text-soft">{draft.education.map((e, i) => <li key={i}>{e}</li>)}</ul>
            </>
          )}
        </Card>
      )}

      <Card className="m-flat p-5">
        <h2 className="mb-4 text-[16px] font-bold">What you're looking for</h2>
        <ProfileEditor value={draft} onChange={(p) => { setDraft(p); setSaved(false) }} />
      </Card>

      {/* Only when there's something to save: a bottom bar on phones (like iOS edit screens), right-aligned buttons on desktop. */}
      {(dirty || saved) && (
        <div className="sheet-up fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-border bg-card/90 px-4 pt-3 pb-[calc(12px+var(--sab))] backdrop-blur-xl md:sticky md:bottom-4 md:justify-end md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
          {dirty && <button type="button" className="btn btn-outline !h-12 flex-1 !rounded-xl md:!h-10 md:flex-none md:!rounded-lg md:bg-card" onClick={() => setDraft(profile)}>Discard</button>}
          <button
            type="button"
            className="btn btn-primary !h-12 flex-[2] !rounded-xl text-[15px] md:!h-10 md:flex-none md:!rounded-lg md:shadow-lg"
            disabled={!dirty}
            onClick={() => {
              const headline = [draft.targetRole, draft.years ? `${Math.round(draft.years)} yrs` : 'Early career', draft.location].filter(Boolean).join(' · ')
              setProfile({ ...draft, headline, updatedAt: new Date().toISOString() })
              setSaved(true)
            }}
          >
            {saved && !dirty ? <><Check className="size-4" />Saved</> : 'Save and re-rank'}
          </button>
        </div>
      )}
    </div>
  )
}
