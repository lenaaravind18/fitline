import { useEffect } from 'react'
import { useStore } from '../lib/store'

/** Snackbar after hiding jobs: "Job hidden · Undo", above the tab bar, gone after 5 seconds. */
export function UndoBar() {
  const { lastHidden, undoHide, clearUndo } = useStore()
  useEffect(() => {
    if (!lastHidden) return
    const t = setTimeout(clearUndo, 5000)
    return () => clearTimeout(t)
  }, [lastHidden, clearUndo])
  if (!lastHidden) return null
  const n = lastHidden.length
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--sab)+76px)] z-[45] flex justify-center px-3 md:bottom-6" role="status" aria-live="polite">
      <div className="snack-in pointer-events-auto flex min-h-12 w-full max-w-[420px] items-center gap-3 rounded-2xl bg-foreground py-1.5 ps-4 pe-1.5 text-background shadow-[0_8px_30px_rgb(0_0_0/0.25)]">
        <span className="flex-1 text-[14px] font-medium">{n === 1 ? 'Job hidden' : `${n} jobs hidden`}</span>
        <button type="button" onClick={undoHide} className="h-10 rounded-xl px-3.5 text-[14px] font-bold active:bg-background/10" style={{ color: 'color-mix(in srgb, var(--primary) 55%, var(--background))' }}>
          Undo
        </button>
      </div>
    </div>
  )
}
