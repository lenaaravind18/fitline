import { Menu, MenuItem, MenuLabel, MenuSeparator } from './Dropdown'
import { ChevronDown, ChevronRight, Edit, Hamburger, Lock, LogOut, Moon, ResumeIcon, Search, Sun, UserRound, X } from './icons'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { isFresh } from '../lib/match'
import { useStore } from '../lib/store'
import { BellIcon, BriefcaseIcon, HomeIcon, ScoutIcon, TrackerIcon } from './TabIcons'
import { Avatar, Brand, Cover, Logo } from './ui'
import { AvatarPicker } from './AvatarPicker'
import { RoleTitle } from './RoleSwitch'
import { logOut, useAccount } from '../lib/account'

export function useNewMatches() {
  const { ranked, profile, lastVisit } = useStore()
  if (!profile) return []
  return ranked.filter((r) => r.fit.overall >= profile.minFit && isFresh(r.job, lastVisit))
}

const NAV = [
  { to: '/', label: 'Home', Icon: HomeIcon, end: true },
  { to: '/jobs', label: 'Jobs', Icon: BriefcaseIcon },
  { to: '/scout', label: 'Scout', Icon: ScoutIcon },
  { to: '/tracker', label: 'My jobs', Icon: TrackerIcon },
  { to: '/alerts', label: 'Alerts', Icon: BellIcon },
]

function useSearch() {
  const nav = useNavigate()
  const loc = useLocation()
  const [q, setQ] = useState('')
  useEffect(() => {
    if (!loc.pathname.startsWith('/jobs')) setQ('')
  }, [loc.pathname])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    ;(document.activeElement as HTMLElement | null)?.blur()
    nav(`/jobs${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`)
  }
  return { q, setQ, submit }
}

export function TopNav() {
  return (
    <>
      <DesktopHeader />
      <PhoneHeader />
      <PhoneTabBar />
    </>
  )
}

function DesktopHeader() {
  const { profile, theme, toggleTheme, setProfile, tracked } = useStore()
  const { account } = useAccount()
  const nav = useNavigate()
  const { q, setQ, submit } = useSearch()
  const alerts = useNewMatches().length
  const trackedCount = Object.keys(tracked).length
  const [picking, setPicking] = useState(false)
  // The Jobs page runs wider (three panels on big screens); the bar matches it so the edges line up.
  const wide = useLocation().pathname.startsWith('/jobs')

  return (
    <header className="sticky top-0 z-40 hidden border-b border-border bg-nav/95 backdrop-blur-md md:block">
      <div className={`mx-auto flex h-[60px] max-w-[1180px] items-center gap-3 px-4 ${wide ? 'xl:max-w-[1440px]' : ''}`}>
        <NavLink to="/" className="flex items-center gap-2" aria-label="nxtrole home">
          <Brand size={32} />
        </NavLink>

        <form onSubmit={submit} className="relative ml-1 w-full max-w-[300px]" role="search">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search roles, skills, companies"
            aria-label="Search jobs"
            className="h-9 w-full rounded-md border border-transparent bg-muted pr-3 pl-9 text-[13.5px] outline-none placeholder:text-muted-foreground focus:border-ring"
          />
        </form>

        <nav className="ml-auto flex h-full items-stretch self-stretch" aria-label="Main">
          {NAV.map(({ to, label, Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `relative flex w-[76px] flex-col items-center justify-center gap-1 text-[12px] leading-none transition-colors ${isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative">
                    <Icon active={isActive} className="size-6" />
                    {label === 'Alerts' && alerts > 0 && <Badge n={alerts} />}
                    {label === 'My jobs' && trackedCount > 0 && <Badge n={trackedCount} />}
                  </span>
                  <span className={isActive ? 'font-semibold' : ''}>{label}</span>
                  {isActive && <span className="absolute inset-x-3 bottom-0 h-[2px] rounded-t-full bg-foreground" aria-hidden="true" />}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="ml-1 flex h-full items-center border-l border-border pl-4">
          <Menu
            align="end"
            className="w-64"
            label="Your account"
            trigger={(props) => (
              <button {...props} className="flex flex-col items-center gap-1 text-[12px] leading-none text-muted-foreground hover:text-foreground aria-expanded:text-foreground">
                <Avatar name={profile?.name || 'You'} size={24} />
                <span className="flex items-center gap-0.5">Me<ChevronDown className="size-3" /></span>
              </button>
            )}
          >
            {profile && (
              <div className="mb-1 flex items-center gap-3 border-b border-line-strong px-2 pt-1.5 pb-3">
                <Avatar name={profile.name} size={40} />
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold">{profile.name}</p>
                  <p className="truncate text-[12px] text-subtle">{profile.headline}</p>
                </div>
              </div>
            )}
            <MenuLabel>Account</MenuLabel>
            <MenuItem icon={<UserRound />} onSelect={() => nav('/profile')}>View and edit profile</MenuItem>
            <MenuItem icon={<Edit />} onSelect={() => setPicking(true)}>Change photo and cover</MenuItem>
            <MenuItem icon={<ResumeIcon />} onSelect={() => nav('/welcome')}>Upload a new resume</MenuItem>
            <MenuSeparator />
            <MenuLabel>Appearance</MenuLabel>
            <MenuItem icon={theme === 'dark' ? <Sun /> : <Moon />} onSelect={toggleTheme}>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</MenuItem>
            <MenuSeparator />
            {account
              ? <MenuItem icon={<LogOut />} onSelect={() => { logOut(); nav('/login') }}>Log out</MenuItem>
              : <MenuItem icon={<Lock />} onSelect={() => nav('/signup')}>Create an account</MenuItem>}
            {profile && (
              <>
                <MenuSeparator />
                <MenuItem
                  variant="destructive"
                  icon={<LogOut />}
                  onSelect={() => {
                    if (confirm('Remove your resume profile from this browser? Your tracker stays.')) {
                      setProfile(null)
                      nav('/welcome')
                    }
                  }}
                >
                  Start over
                </MenuItem>
              </>
            )}
            <p className="px-2 pt-2 pb-1 text-[11px] leading-snug text-subtle">Free. Your resume stays in this browser and is never uploaded.</p>
          </Menu>
        </div>
      </div>
      {picking && <AvatarPicker name={profile?.name || "You"} onClose={() => setPicking(false)} />}
    </header>
  )
}


/** Phone title per tab. Sub-screens (Scout, Profile) draw their own back bar instead. */
/** Phone header: the menu button (your profile and everything else), then the screen's title. */
const PHONE_TITLES: [RegExp, string][] = [[/^\/jobs/, 'Jobs'], [/^\/tracker/, 'My jobs'], [/^\/alerts/, 'Alerts']]

function PhoneHeader() {
  const { profile } = useStore()
  const { q, setQ, submit } = useSearch()
  const loc = useLocation()
  const [menu, setMenu] = useState(false)
  const [searching, setSearching] = useState(false)
  useEffect(() => setSearching(false), [loc.pathname])
  if (/^\/(scout|profile)/.test(loc.pathname)) return null
  const title = PHONE_TITLES.find(([re]) => re.test(loc.pathname))?.[1]
  const onJobs = loc.pathname.startsWith('/jobs')
  return (
    <header className={`sticky top-0 z-40 border-b bg-nav/85 pt-[var(--sat)] backdrop-blur-xl md:hidden ${onJobs ? 'border-transparent' : 'border-border'}`}>
      <div className="flex h-[56px] items-center gap-2 px-2.5">
        <button type="button" onClick={() => setMenu(true)} aria-label="Open menu" aria-haspopup="dialog" aria-expanded={menu} className="grid size-11 shrink-0 place-items-center rounded-full active:bg-muted">
          {/* Your photo with a small menu badge, so it reads as both "you" and "menu". */}
          <span className="relative">
            <Avatar name={profile?.name || 'You'} size={36} />
            <span className="absolute -right-1.5 -bottom-1 grid size-[17px] place-items-center rounded-full bg-card text-foreground shadow-[0_0_0_1.5px_var(--card),0_1px_3px_rgb(0_0_0/.18)]" aria-hidden="true">
              <Hamburger className="size-3" />
            </span>
          </span>
        </button>
        {onJobs && searching ? (
          <form onSubmit={(e) => { submit(e); setSearching(false) }} className="relative flex-1" role="search">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onBlur={() => { if (!q.trim()) setSearching(false) }}
              placeholder="Role, skill or company"
              aria-label="Search jobs"
              enterKeyHint="search"
              className="h-10 w-full rounded-full border border-transparent bg-muted pr-4 pl-10 text-[16px] outline-none placeholder:text-muted-foreground focus:border-ring"
            />
          </form>
        ) : (
          <>
            {title ? <p className="flex-1 truncate text-[20px] font-bold tracking-[-0.02em]">{title}</p> : (
              // Home: one title per screen, and it does something: which of your roles the feed shows.
              profile ? <RoleTitle size={18} className="min-w-0 flex-1" /> : <p className="flex-1 truncate text-[20px] font-bold tracking-[-0.02em]">nxtrole</p>
            )}
            {onJobs && <button type="button" onClick={() => setSearching(true)} className="grid size-11 place-items-center rounded-full active:bg-muted" aria-label="Search jobs"><Search className="size-[22px]" /></button>}
            {!title && !onJobs && <NavLink to="/" aria-label="nxtrole home" className="grid size-11 shrink-0 place-items-center"><Logo size={28} /></NavLink>}
          </>
        )}
      </div>
      {menu && <PhoneMenu onClose={() => setMenu(false)} />}
    </header>
  )
}

/** Full-screen side menu on phones: who you are, your numbers, then everything else in one list. */
function PhoneMenu({ onClose }: { onClose: () => void }) {
  const { profile, ranked, tracked, theme, toggleTheme, setProfile } = useStore()
  const { account } = useAccount()
  const nav = useNavigate()
  const loc = useLocation()
  const alerts = useNewMatches().length
  const [picking, setPicking] = useState(false)
  const [start] = useState(loc.key)

  // Close when the route changes or on Escape, and keep the page underneath still.
  useEffect(() => { if (loc.key !== start) onClose() }, [loc.key, start, onClose])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  const t = Object.values(tracked)
  const go = (to: string) => () => nav(to)
  const stats = profile
    ? [
        { n: ranked.filter((r) => r.fit.overall >= profile.minFit).length, label: 'Matches', to: '/jobs' },
        { n: t.filter((x) => x.stage === 'Saved').length, label: 'Saved', to: '/tracker' },
        { n: t.filter((x) => x.stage !== 'Saved').length, label: 'Applied', to: '/tracker' },
      ]
    : []

  if (picking) return <AvatarPicker name={profile?.name || 'You'} onClose={() => setPicking(false)} />

  return createPortal(
    <div className="drawer-in fixed inset-0 z-[55] flex flex-col overflow-y-auto overscroll-contain bg-card md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <Cover height={130} className="shrink-0">
        <button type="button" onClick={onClose} aria-label="Close menu" className="absolute top-[calc(10px+var(--sat))] right-3 grid size-11 place-items-center rounded-full bg-black/30 text-white backdrop-blur-md active:bg-black/45">
          <X className="size-5" />
        </button>
      </Cover>

      <div className="relative -mt-12 px-5">
        <button type="button" onClick={() => setPicking(true)} aria-label="Change photo and cover" className="rounded-full">
          <Avatar name={profile?.name || 'You'} size={84} className="ring-4 ring-[var(--card)]" />
        </button>
        <p className="mt-2 truncate text-[22px] leading-tight font-bold tracking-[-0.02em]">{profile?.name || 'You'}</p>
        {profile?.headline && <p className="mt-0.5 line-clamp-2 text-[14px] text-muted-foreground">{profile.headline}</p>}
        <button type="button" onClick={go('/profile')} className="mt-1.5 text-[14px] font-semibold text-primary">View profile</button>

        {stats.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {stats.map((x) => (
              <button key={x.label} type="button" onClick={go(x.to)} className="card press !rounded-2xl px-3 py-2.5 text-left">
                <p className="font-mono text-[20px] leading-tight font-semibold tabular-nums">{x.n}</p>
                <p className="text-[12px] font-semibold text-muted-foreground">{x.label}</p>
              </button>
            ))}
          </div>
        )}
      </div>

      <nav className="mt-5 flex-1 px-4" aria-label="Menu">
        <p className="px-1 pb-1 text-[11px] font-semibold tracking-[.09em] text-muted-foreground uppercase">Your profile</p>
        <MenuRow icon={<UserRound />} onClick={go('/profile')}>View and edit profile</MenuRow>
        <MenuRow icon={<Edit />} onClick={() => setPicking(true)}>Change photo and cover</MenuRow>
        <MenuRow icon={<ResumeIcon />} onClick={go('/welcome')}>Upload a new resume</MenuRow>

        <p className="px-1 pt-4 pb-1 text-[11px] font-semibold tracking-[.09em] text-muted-foreground uppercase">Jobs</p>
        <MenuRow icon={<ScoutIcon className="size-5" />} onClick={go('/scout')}>Scout, your job agent</MenuRow>
        <MenuRow icon={<TrackerIcon className="size-5" />} onClick={go('/tracker')} count={t.length}>My jobs</MenuRow>
        <MenuRow icon={<BellIcon className="size-5" />} onClick={go('/alerts')} count={alerts}>Alerts</MenuRow>

        <p className="px-1 pt-4 pb-1 text-[11px] font-semibold tracking-[.09em] text-muted-foreground uppercase">Settings</p>
        <button type="button" role="switch" aria-checked={theme === 'dark'} onClick={toggleTheme} className="m-li">
          <span className="ic">{theme === 'dark' ? <Moon /> : <Sun />}</span>
          <span className="flex-1">Dark mode</span>
          <span className="m-switch" aria-hidden="true" aria-checked={theme === 'dark'} />
        </button>
        {account
          ? <MenuRow icon={<LogOut />} onClick={() => { logOut(); nav('/login') }}>Log out</MenuRow>
          : <MenuRow icon={<Lock />} onClick={go('/signup')}>Create an account</MenuRow>}
        {profile && (
          <button
            type="button"
            className="m-li text-danger"
            onClick={() => {
              if (confirm('Remove your resume profile from this phone? Your saved jobs stay.')) {
                setProfile(null)
                nav('/welcome')
              }
            }}
          >
            <span className="ic !bg-[var(--tag-red-bg)] !text-danger"><LogOut /></span>
            <span className="flex-1">Start over</span>
          </button>
        )}
      </nav>

      <div className="flex items-center gap-3 px-5 pt-4 pb-[calc(20px+var(--sab))]">
        <Brand size={24} />
        <p className="text-[12px] leading-snug text-muted-foreground">Free. Your resume stays on this phone and is never uploaded.</p>
      </div>
    </div>,
    document.body,
  )
}

function MenuRow({ icon, onClick, count, children }: { icon: ReactNode; onClick: () => void; count?: number; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="m-li">
      <span className="ic">{icon}</span>
      <span className="flex-1">{children}</span>
      {!!count && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 font-mono text-[12px] font-semibold text-primary-foreground">{count > 99 ? '99+' : count}</span>}
      <ChevronRight className="size-4 text-muted-foreground" />
    </button>
  )
}

/** Bottom bar: five tabs; the active one gets its filled icon on a brand-tinted pill. */
/** True while a text field has focus on a phone, i.e. while the on-screen keyboard is up. */
function useTyping() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const field = (t: EventTarget | null) => t instanceof HTMLElement && (t.matches('textarea, [contenteditable], input:not([type=checkbox], [type=radio], [type=range], [type=file], [type=button], [type=submit])'))
    const inn = (e: FocusEvent) => { if (field(e.target) && matchMedia('(pointer: coarse)').matches) setOn(true) }
    const out = () => setOn(false)
    document.addEventListener('focusin', inn)
    document.addEventListener('focusout', out)
    return () => { document.removeEventListener('focusin', inn); document.removeEventListener('focusout', out) }
  }, [])
  return on
}

function PhoneTabBar() {
  const { tracked } = useStore()
  const alerts = useNewMatches().length
  const trackedCount = Object.keys(tracked).length
  const loc = useLocation()
  const typing = useTyping()
  const tabs = [
    { to: '/', label: 'Home', Icon: HomeIcon, end: true, badge: 0 },
    { to: '/jobs', label: 'Jobs', Icon: BriefcaseIcon, end: false, badge: 0 },
    { to: '/scout', label: 'Scout', Icon: ScoutIcon, end: false, badge: 0 },
    { to: '/tracker', label: 'My jobs', Icon: TrackerIcon, end: false, badge: trackedCount },
    { to: '/alerts', label: 'Alerts', Icon: BellIcon, end: false, badge: alerts },
  ]
  // Tabs only on top-level screens: Scout (a full-screen chat) and Profile (a sub-screen) go without,
  // and the bar steps aside while the keyboard is up instead of riding on top of it.
  if (typing || /^\/(scout|profile)/.test(loc.pathname)) return null
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-nav/90 pb-[var(--sab)] backdrop-blur-xl md:hidden" aria-label="Main">
      <div className="flex h-[58px]">
        {tabs.map(({ to, label, Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] leading-none transition-colors ${isActive ? 'font-semibold text-primary' : 'font-medium text-muted-foreground active:text-foreground'}`
            }
          >
            {({ isActive }) => (
              <>
                <span className={`relative grid h-7 w-14 place-items-center rounded-full transition-colors ${isActive ? 'bg-primary-soft' : ''}`}>
                  <span className="relative"><Icon active={isActive} className="size-6" />{badge > 0 && <Badge n={badge} />}</span>
                </span>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

function Badge({ n }: { n: number }) {
  return (
    <span className={`absolute -top-1 -right-2.5 grid h-[16px] min-w-[16px] place-items-center rounded-full px-1 text-[10px] leading-none font-bold text-white ring-2 ring-[var(--nav)] bg-[#ff3b30]`}>
      {n > 99 ? '99+' : n}
    </span>
  )
}
