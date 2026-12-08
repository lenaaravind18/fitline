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

function Shell() {
  const { profile } = useStore()
  const loc = useLocation()
  // New tab: start at the top. Back from a job to the Jobs list: keep the place in the list.
  const prev = useRef(loc.pathname)
  useEffect(() => {
    const within = prev.current.startsWith('/jobs') && loc.pathname.startsWith('/jobs')
    if (!within) window.scrollTo(0, 0)
    prev.current = loc.pathname
  }, [loc.pathname])
  if (!profile) return <Navigate to="/welcome" replace />
  return (
    <>
      <TopNav />
      <Outlet />
      <UndoBar />
    </>
  )
}

export default function App() {
  return (
    <StoreProvider>
      {/* Hash routes so the app works on any free static host without server rewrites. */}
      <HashRouter>
        <Routes>
          <Route path="/welcome" element={<Welcome />} />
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
