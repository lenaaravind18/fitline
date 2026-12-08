import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * Native-style bottom sheet: dimmed backdrop, grab handle, title, content that scrolls, safe-area padding.
 * Closes on backdrop tap, Escape, the back gesture's Escape, or a downward drag on the handle area.
 */
export function Sheet({ title, onClose, children, action, footer }: { title: string; onClose: () => void; children: ReactNode; action?: ReactNode; footer?: (close: () => void) => ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const [dragging, setDragging] = useState(false)
  const start = useRef<number | null>(null)

  const close = () => { setLeaving(true); setTimeout(onClose, 180) }

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLElement>('[aria-checked="true"], button')?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    const html = document.documentElement
    const was = html.style.overflow
    html.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); html.style.overflow = was; prev?.focus?.({ preventScroll: true }) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const down = (e: React.PointerEvent) => { start.current = e.clientY; setDragging(true); (e.target as HTMLElement).setPointerCapture?.(e.pointerId) }
  const move = (e: React.PointerEvent) => { if (start.current != null) setDrag(Math.max(0, e.clientY - start.current)) }
  const up = () => { if (start.current == null) return; start.current = null; setDragging(false); if (drag > 90) close(); else setDrag(0) }

  return createPortal(
    <div className={`fixed inset-0 z-[70] flex items-end justify-center ${leaving ? 'sheet-fade-out' : 'sheet-fade'}`} role="presentation">
      <div className="absolute inset-0 bg-black/45" onClick={close} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative w-full max-w-[560px] rounded-t-[20px] bg-card pb-[calc(8px+var(--sab))] shadow-[0_-8px_40px_rgb(0_0_0/0.18)] ${leaving ? 'sheet-out' : 'sheet-up'}`}
        style={{ transform: drag ? `translateY(${drag}px)` : undefined, transition: dragging ? 'none' : undefined }}
      >
        <div className="touch-none cursor-grab select-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className="mx-auto mt-2 h-[5px] w-9 rounded-full bg-line-strong" aria-hidden="true" />
          <div className="flex items-center justify-between px-5 pt-3 pb-2">
            <h2 className="text-[17px] font-bold tracking-[-0.01em]">{title}</h2>
            {action}
          </div>
        </div>
        <div className="max-h-[65dvh] overflow-y-auto overscroll-contain px-2">{children}</div>
        {footer && <div className="mt-1 flex gap-2 border-t border-border px-4 pt-3">{footer(close)}</div>}
      </div>
    </div>,
    document.body,
  )
}

/** One choice in a sheet: full-width 52px row, label on the left, a check on the right when chosen. */
export function SheetOption({ label, hint, selected, onSelect, multi = false }: { label: string; hint?: string; selected: boolean; onSelect: () => void; multi?: boolean }) {
  return (
    <button
      type="button"
      role={multi ? 'checkbox' : 'radio'}
      aria-checked={selected}
      onClick={onSelect}
      className={`flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3 text-left text-[16px] transition-colors active:bg-muted ${selected ? 'font-semibold text-foreground' : 'text-foreground'}`}
    >
      <span className="flex-1">{label}</span>
      {hint && <span className="text-[13px] text-muted-foreground">{hint}</span>}
      <span className={`grid size-6 place-items-center ${multi ? 'rounded-md' : 'rounded-full'} ${selected ? 'bg-primary text-primary-foreground' : 'border-2 border-[var(--input)]'}`} aria-hidden="true">
        {selected && <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.5l3 3 6-7" /></svg>}
      </span>
    </button>
  )
}
