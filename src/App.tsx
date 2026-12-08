import { HashRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect, useRef } from 'react'
import { TopNav } from './components/TopNav'
import { UndoBar } from './components/UndoBar'
import { StoreProvider, useStore } from './lib/store'
import { Alerts } from './pages/Alerts'
import { Home } from './pages/Home'
import { Jobs } from './pages/Jobs'
import { Profile } from './pages/Profile'
import { Scout } from './pages/Scout'
import { Tracker } from './pages/Tracker'
import { Welcome } from './pages/Welcome'
import { GUEST, LogIn, SignUp, Start } from './pages/Auth'
import { useAccount } from './lib/account'

function Shell() {
  const { profile } = useStore()
  const { account, signedIn } = useAccount()
  const loc = useLocation()
  // New tab: start at the top. Back from a job to the Jobs list: keep the place in the list.
  const prev = useRef(loc.pathname)
  useEffect(() => {
    const within = prev.current.startsWith('/jobs') && loc.pathname.startsWith('/jobs')
    if (!within) window.scrollTo(0, 0)
    prev.current = loc.pathname
  }, [loc.pathname])
  // Logged out: the app waits behind the log-in screen. No resume yet: the resume step (or the intro, for someone new).
  if (account && !signedIn) return <Navigate to="/login" replace />
  if (!profile) return <Navigate to={account || sessionStorage.getItem(GUEST) ? '/welcome' : '/start'} replace />
  return (
    <>
      <TopNav />
      <Outlet />
      <UndoBar />
    </>
  )
}

/** Intro, sign-up and log-in: someone already in goes straight to their matches. */
function AuthGate({ children, signup = false }: { children: React.ReactNode; signup?: boolean }) {
  const { profile } = useStore()
  const { account, signedIn } = useAccount()
  // Sign-up stays open to someone using the app without an account, so they can make one.
  if (profile && (signedIn || (!account && !signup))) return <Navigate to="/" replace />
  return <>{children}</>
}

/** The resume step needs an account, a guest visit, or an existing profile to change. */
function WelcomeGate() {
  const { profile } = useStore()
  const { account, signedIn } = useAccount()
  if (account && !signedIn) return <Navigate to="/login" replace />
  if (!account && !profile && !sessionStorage.getItem(GUEST)) return <Navigate to="/start" replace />
  return <Welcome />
}

export default function App() {
  return (
    <StoreProvider>
      {/* Hash routes so the app works on any free static host without server rewrites. */}
      <HashRouter>
        <Routes>
          <Route path="/start" element={<AuthGate><Start /></AuthGate>} />
          <Route path="/signup" element={<AuthGate signup><SignUp /></AuthGate>} />
          <Route path="/login" element={<AuthGate><LogIn /></AuthGate>} />
          <Route path="/welcome" element={<WelcomeGate />} />
          <Route element={<Shell />}>
            <Route index element={<Home />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/jobs/:id" element={<Jobs />} />
            <Route path="/scout" element={<Scout />} />
            <Route path="/tracker" element={<Tracker />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/profile" element={<Profile />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </StoreProvider>
  )
}
