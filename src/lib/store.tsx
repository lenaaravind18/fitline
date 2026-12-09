import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { saveAnswer } from './apply'
import { BOARDS, cacheFresh, cleanLocation, loadAllJobs, readCache, roleQuery, TTL, type FeedStatus, type Job } from './jobs'
import { rankJobs, type Ranked } from './match'
import { setNativeTheme } from './native'
import type { Profile } from './parse'

export const STAGES = ['Saved', 'Applied', 'Interview', 'Offer', 'Closed'] as const
export type Stage = (typeof STAGES)[number]

export interface Tracked {
  stage: Stage
  job: Omit<Job, 'html'>
  fit?: number
  note?: string
  updatedAt: string
}

interface Store {
  profile: Profile | null
  setProfile: (p: Profile | null) => void
  tracked: Record<string, Tracked>
  track: (job: Job, stage: Stage | null, fit?: number) => void
  setNote: (id: string, note: string) => void
  theme: 'dark' | 'light'
  toggleTheme: () => void
  jobs: Job[]
  feed: FeedStatus[]
  loading: boolean
  fetchedAt: number | null
  refresh: () => void
  ranked: Ranked[]
  lastVisit: number
  hidden: Set<string>
  /** Hides one or more jobs and offers Undo for a few seconds. */
  hide: (ids: string | string[]) => void
  /** The last hide, while its Undo is still on screen. */
  lastHidden: string[] | null
  undoHide: () => void
  clearUndo: () => void
}

const Ctx = createContext<Store | null>(null)

// Read once per page load (outside React, so StrictMode's double render can't overwrite it).
const LAST_VISIT: number = (() => {
  let prev = Date.now() - 7 * 86400000
  try {
    const v = localStorage.getItem('fitline.lastVisit')
    if (v) prev = +v
    localStorage.setItem('fitline.lastVisit', String(Date.now()))
  } catch { /* ignore */ }
  return prev
})()

function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
function save(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* storage unavailable */ }
}

const AUTH_ROUTE = /^#\/(start|signup|login)([/?]|$)/
/** Runs `fn` now, or once the page leaves the auth screens. Returns a cancel function. */
function whenPastAuth(fn: () => void) {
  if (!AUTH_ROUTE.test(location.hash)) { fn(); return () => {} }
  const on = () => { if (!AUTH_ROUTE.test(location.hash)) { window.removeEventListener('hashchange', on); fn() } }
  window.addEventListener('hashchange', on)
  return () => window.removeEventListener('hashchange', on)
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [profile, setProfileState] = useState<Profile | null>(() => load('fitline.profile', null))
  const [tracked, setTracked] = useState<Record<string, Tracked>>(() => Object.fromEntries(Object.entries(load<Record<string, Tracked>>('fitline.tracked', {})).map(([k, t]) => [k, { ...t, job: { ...t.job, location: cleanLocation(t.job.location) } }])))
  const [hiddenArr, setHidden] = useState<string[]>(() => load('fitline.hidden', []))
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (document.documentElement.classList.contains('light') ? 'light' : 'dark'))
  const [jobs, setJobs] = useState<Job[]>([])
  const [fetchedAt, setFetchedAt] = useState<number | null>(null)
  const [feed, setFeed] = useState<FeedStatus[]>(() => BOARDS.map((board) => ({ board, state: 'loading', count: 0 })))
  const [loading, setLoading] = useState(true)
  const lastVisit = LAST_VISIT

  const setProfile = useCallback((p: Profile | null) => {
    setProfileState(p)
    if (p) {
      save('fitline.profile', p)
      // The same answers application forms ask for, so they're typed once.
      if (p.ctc) saveAnswer('currentSalary', `${p.ctc} LPA`)
      if (p.notice) saveAnswer('noticePeriod', p.notice)
    }
    else try { localStorage.removeItem('fitline.profile') } catch { /* ignore */ }
  }, [])

  const track = useCallback((job: Job, stage: Stage | null, fit?: number) => {
    setTracked((t) => {
      const next = { ...t }
      if (!stage) delete next[job.id]
      else {
        const { html: _html, ...compact } = job
        next[job.id] = { stage, job: compact, fit: fit ?? t[job.id]?.fit, note: t[job.id]?.note, updatedAt: new Date().toISOString() }
      }
      save('fitline.tracked', next)
      return next
    })
  }, [])

  const setNote = useCallback((id: string, note: string) => {
    setTracked((t) => {
      if (!t[id]) return t
      const next = { ...t, [id]: { ...t[id], note } }
      save('fitline.tracked', next)
      return next
    })
  }, [])

  const [lastHidden, setLastHidden] = useState<string[] | null>(null)
  const hide = useCallback((ids: string | string[]) => {
    const list = Array.isArray(ids) ? ids : [ids]
    setHidden((h) => {
      const next = [...h, ...list].slice(-500)
      save('fitline.hidden', next)
      return next
    })
    setLastHidden(list)
  }, [])
  const undoHide = useCallback(() => {
    setLastHidden((last) => {
      if (last) setHidden((h) => { const next = h.filter((id) => !last.includes(id)); save('fitline.hidden', next); return next })
      return null
    })
  }, [])
  const clearUndo = useCallback(() => setLastHidden(null), [])

  const toggleTheme = useCallback(() => {
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark'
      document.documentElement.classList.toggle('light', next === 'light')
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', next === 'light' ? '#ffffff' : '#17181b')
      setNativeTheme(next)
      try { localStorage.setItem('fitline.theme', next) } catch { /* ignore */ }
      return next
    })
  }, [])

  const queryRef = useRef('')
  queryRef.current = roleQuery(profile?.targetRole)
  const abort = useRef<AbortController | null>(null)
  const refresh = useCallback(() => {
    abort.current?.abort()
    const ac = new AbortController()
    abort.current = ac
    setLoading(true)
    let lastPaint = 0
    // Feed updates are low priority, so typing and taps are never held up by re-ranking.
    loadAllJobs((status, partial) => {
      startTransition(() => {
        setFeed(status)
        // Show jobs as boards arrive, but don't re-rank on every single board.
        if (Date.now() - lastPaint > 600 || status.every((s) => s.state !== 'loading')) {
          lastPaint = Date.now()
          setJobs(partial)
        }
      })
    }, ac.signal, queryRef.current)
      .then((all) => {
        if (ac.signal.aborted) return
        startTransition(() => {
          setJobs(all)
          setFetchedAt(Date.now())
        })
      })
      .finally(() => { if (!ac.signal.aborted) setLoading(false) })
  }, [])

  // Show the cached feed at once; fetch a fresh one when it is older than a few hours.
  useEffect(() => {
    let live = true
    let hold = () => {}
    readCache().then((c) => {
      if (!live) return
      if (c) {
        setJobs(c.jobs)
        setFetchedAt(c.at)
        setFeed(BOARDS.map((board) => ({ board, state: 'ok', count: c.jobs.filter((j) => j.board === board.slug).length })))
      }
      // A new target role needs a fresh search of the big employers.
      // Wait until the person is past the intro, sign up and log in screens, so typing there stays quick.
      if (!cacheFresh(c) || (c?.query || '') !== queryRef.current) hold = whenPastAuth(refresh)
      else setLoading(false)
    })
    return () => {
      live = false
      hold()
      abort.current?.abort()
    }
  }, [refresh])

  // Keep the feed live: when the app comes back to the screen (or every half hour while it stays
  // open) and the jobs are older than the cache window, fetch fresh ones in the background.
  const stale = useRef({ fetchedAt, loading })
  useEffect(() => { stale.current = { fetchedAt, loading } }, [fetchedAt, loading])
  useEffect(() => {
    const maybe = () => {
      const { fetchedAt: at, loading: busy } = stale.current
      if (document.visibilityState === 'visible' && !busy && at && Date.now() - at > TTL) refresh()
    }
    document.addEventListener('visibilitychange', maybe)
    const id = setInterval(maybe, 30 * 60 * 1000)
    return () => { document.removeEventListener('visibilitychange', maybe); clearInterval(id) }
  }, [refresh])

  // Changing the target role re-searches the big employers (after the first load has settled).
  const q = roleQuery(profile?.targetRole)
  const lastQ = useRef<string | null>(null)
  useEffect(() => {
    if (lastQ.current !== null && lastQ.current !== q) refresh()
    lastQ.current = q
  }, [q, refresh])

  const hidden = useMemo(() => new Set(hiddenArr), [hiddenArr])
  const ranked = useMemo(() => (profile ? rankJobs(jobs.filter((j) => !hidden.has(j.id)), profile) : []), [jobs, profile, hidden])

  const value: Store = { profile, setProfile, tracked, track, setNote, theme, toggleTheme, jobs, feed, loading, fetchedAt, refresh, ranked, lastVisit, hidden, hide, lastHidden, undoHide, clearUndo }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}
