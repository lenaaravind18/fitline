import { Menu, MenuItem, MenuLabel, MenuSeparator } from './Dropdown'
import { ChevronDown, Edit, LogOut, Moon, ResumeIcon, Search, Sun, UserRound } from './icons'
import { useEffect, useState, type FormEvent } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../lib/store'
import { BellIcon, BriefcaseIcon, HomeIcon, PlusSquareIcon, TrackerIcon } from './TabIcons'
import { Avatar, Logo } from './ui'
import { AvatarPicker } from './AvatarPicker'

export function useNewMatches() {
  const { ranked, profile, lastVisit } = useStore()
  if (!profile) return []
  return ranked.filter((r) => r.fit.overall >= profile.minFit && +new Date(r.job.firstSeen) > lastVisit)
}

const NAV = [
  { to: '/', label: 'Home', Icon: HomeIcon, end: true },
  { to: '/jobs', label: 'Jobs', Icon: BriefcaseIcon },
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
        <NavLink to="/" className="flex items-center gap-2" aria-label="Fitwise home">
          <Logo size={32} />
          <span className="text-[16px] font-bold tracking-tight">Fitwise</span>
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
                    {label === 'My jobs' && trackedCount > 0 && <Badge n={trackedCount} muted />}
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
            <MenuItem icon={<Edit />} onSelect={() => setPicking(true)}>Change avatar and cover</MenuItem>
            <MenuItem icon={<ResumeIcon />} onSelect={() => nav('/welcome')}>Upload a new resume</MenuItem>
            <MenuSeparator />
            <MenuLabel>Appearance</MenuLabel>
            <MenuItem icon={theme === 'dark' ? <Sun /> : <Moon />} onSelect={toggleTheme}>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</MenuItem>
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

/** LinkedIn-app style: your photo on the left, search in the middle, one action on the right. */
function PhoneHeader() {
  const { profile, theme, toggleTheme } = useStore()
  const nav = useNavigate()
  const { q, setQ, submit } = useSearch()
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-nav/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl md:hidden">
      <div className="flex h-[56px] items-center gap-2.5 px-3">
        <button type="button" onClick={() => nav('/profile')} aria-label="Your profile" className="grid size-11 shrink-0 place-items-center">
          <Avatar name={profile?.name || 'You'} size={34} />
        </button>
        <form onSubmit={submit} className="relative flex-1" role="search">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search jobs"
            aria-label="Search jobs"
            enterKeyHint="search"
            className="h-10 w-full rounded-full border border-transparent bg-muted pr-3 pl-9 text-[16px] outline-none placeholder:text-muted-foreground focus:border-ring"
          />
        </form>
        <button type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground active:bg-muted">
          {theme === 'dark' ? <Sun className="size-[22px]" /> : <Moon className="size-[22px]" />}
        </button>
      </div>
    </header>
  )
}

/** LinkedIn-app bottom bar: five tabs, solid bar, filled icon + top indicator on the active tab. */
function PhoneTabBar() {
  const { tracked } = useStore()
  const alerts = useNewMatches().length
  const trackedCount = Object.keys(tracked).length
  const tabs = [
    { to: '/', label: 'Home', Icon: HomeIcon, end: true, badge: 0 },
    { to: '/tracker', label: 'My jobs', Icon: TrackerIcon, end: false, badge: trackedCount, muted: true },
    { to: '/welcome', label: 'Resume', Icon: PlusSquareIcon, end: false, badge: 0 },
    { to: '/alerts', label: 'Alerts', Icon: BellIcon, end: false, badge: alerts },
    { to: '/jobs', label: 'Jobs', Icon: BriefcaseIcon, end: false, badge: 0 },
  ]
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-nav pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
      <div className="flex h-[56px]">
        {tabs.map(({ to, label, Icon, end, badge, muted }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex flex-1 flex-col items-center justify-center gap-[3px] text-[11px] leading-none transition-colors active:bg-muted ${isActive ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground'}`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && <span className="absolute top-0 left-1/2 h-[2px] w-12 -translate-x-1/2 rounded-b-full bg-foreground" aria-hidden="true" />}
                <span className="relative">
                  <Icon active={isActive} className="size-6" />
                  {badge > 0 && <Badge n={badge} muted={muted} />}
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

function Badge({ n, muted }: { n: number; muted?: boolean }) {
  return (
    <span className={`absolute -top-1 -right-2.5 grid h-[16px] min-w-[16px] place-items-center rounded-full px-1 text-[10px] leading-none font-bold text-white ring-2 ring-[var(--nav)] ${muted ? 'bg-faint' : 'bg-primary'}`}>
      {n > 99 ? '99+' : n}
    </span>
  )
}
