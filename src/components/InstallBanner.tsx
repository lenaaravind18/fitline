import { Download, Share, X } from './icons'
import { useEffect, useState } from 'react'
import { isStandalone } from '../lib/useMedia'
import { Logo } from './ui'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    listeners.forEach((l) => l())
  })
}

const KEY = 'fitline.installDismissed'

/** "Add Fitwise to your home screen": one tap on Android/Chrome, Share-sheet steps on iPhone. */
export function InstallBanner() {
  const [canPrompt, setCanPrompt] = useState(!!deferred)
  const [hidden, setHidden] = useState(() => {
    try { return isStandalone() || !!localStorage.getItem(KEY) } catch { return isStandalone() }
  })
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)

  useEffect(() => {
    const l = () => setCanPrompt(true)
    listeners.add(l)
    return () => { listeners.delete(l) }
  }, [])

  if (hidden || (!canPrompt && !ios)) return null

  const dismiss = () => {
    setHidden(true)
    try { localStorage.setItem(KEY, '1') } catch { /* ignore */ }
  }

  return (
    <div className="card m-flat fade-in flex items-center gap-3 p-3 md:hidden">
      <Logo size={40} />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold">Get the Fitwise app</p>
        {ios ? (
          <p className="text-[12.5px] text-muted-foreground">
            Tap <Share className="inline size-3.5 align-[-2px]" /> Share, then “Add to Home Screen”. Free.
          </p>
        ) : (
          <p className="text-[12.5px] text-muted-foreground">Opens full screen, works offline. Free.</p>
        )}
      </div>
      {!ios && canPrompt && (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={async () => {
            if (!deferred) return
            await deferred.prompt()
            const { outcome } = await deferred.userChoice
            deferred = null
            setCanPrompt(false)
            if (outcome === 'accepted') setHidden(true)
          }}
        >
          <Download className="size-4" />Install
        </button>
      )}
      <button type="button" onClick={dismiss} className="grid size-9 place-items-center rounded-full text-muted-foreground active:bg-muted" aria-label="Dismiss">
        <X className="size-4" />
      </button>
    </div>
  )
}
