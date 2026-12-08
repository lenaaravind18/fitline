// React port of the KEBS B2B SaaS dropdowns (Spartan "helm" dropdown-menu and select):
// same classes, tokens, motion and keyboard behaviour, without Angular.
import {
  createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState,
  type HTMLAttributes, type KeyboardEvent, type ReactNode, type Ref,
} from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown } from './icons'
import { Sheet, SheetOption } from './Sheet'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/* ---------- Positioning ---------- */

type Align = 'start' | 'end'
type Side = 'bottom' | 'top'
interface Pos { top: number; left: number; minWidth?: number; maxHeight: number; side: Side }

function place(trigger: HTMLElement, panel: HTMLElement, align: Align, matchWidth: boolean, cap: number, offset = 4): Pos {
  const r = trigger.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight
  const pad = 8
  const w = Math.max(panel.offsetWidth, matchWidth ? r.width : 0)
  const h = panel.scrollHeight
  const below = vh - r.bottom - pad - offset
  const above = r.top - pad - offset
  const side: Side = h > below && above > below ? 'top' : 'bottom'
  const maxHeight = Math.min(cap, side === 'bottom' ? below : above) // selects cap at max-h-72 like KEBS; menus use the screen
  const top = side === 'bottom' ? r.bottom + offset : Math.max(pad, r.top - offset - Math.min(h, maxHeight))
  let left = align === 'end' ? r.right - w : r.left
  left = Math.min(Math.max(pad, left), vw - w - pad)
  return { top, left, minWidth: matchWidth ? r.width : undefined, maxHeight, side }
}

/** Open state, outside click, Escape, scroll/resize repositioning and the close animation. */
function usePopover(align: Align, matchWidth: boolean, cap = 288) {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [pos, setPos] = useState<Pos | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const close = useCallback((focusTrigger = true) => {
    setOpen(false)
    if (focusTrigger) triggerRef.current?.focus()
  }, [])

  useEffect(() => {
    if (open) { setMounted(true); return }
    if (!mounted) return
    const t = setTimeout(() => { setMounted(false); setPos(null) }, 150)
    return () => clearTimeout(t)
  }, [open, mounted])

  useLayoutEffect(() => {
    if (!open || !mounted) return
    const update = () => triggerRef.current && panelRef.current && setPos(place(triggerRef.current, panelRef.current, align, matchWidth, cap))
    update()
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!panelRef.current?.contains(t) && !triggerRef.current?.contains(t)) close(false)
    }
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    document.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open, mounted, align, matchWidth, cap, close])

  return { open, setOpen, mounted, pos, triggerRef, panelRef, close }
}

/** Arrow keys, Home/End and type-to-jump across the panel's items. */
function onPanelKeys(e: KeyboardEvent<HTMLDivElement>, close: (focus?: boolean) => void) {
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-dd-item]:not([data-disabled])')]
  const i = items.indexOf(document.activeElement as HTMLElement)
  const go = (n: number) => { e.preventDefault(); items[(n + items.length) % items.length]?.focus() }
  if (e.key === 'ArrowDown') go(i + 1)
  else if (e.key === 'ArrowUp') go(i - 1)
  else if (e.key === 'Home') go(0)
  else if (e.key === 'End') go(items.length - 1)
  else if (e.key === 'Escape') { e.preventDefault(); close() }
  else if (e.key === 'Tab') close(false)
  else if (e.key.length === 1 && /\S/.test(e.key)) {
    const k = e.key.toLowerCase()
    const from = items.slice(i + 1).concat(items.slice(0, i + 1))
    from.find((el) => el.textContent?.trim().toLowerCase().startsWith(k))?.focus()
  }
}

function Panel({ p, className, role, label, children }: {
  p: ReturnType<typeof usePopover>; className?: string; role: 'menu' | 'listbox'; label?: string; children: ReactNode
}) {
  const focused = useRef(false)
  useEffect(() => {
    if (!p.open || !p.pos || focused.current) return
    focused.current = true
    const el = p.panelRef.current
    ;(el?.querySelector<HTMLElement>('[data-dd-item][aria-selected=true]') || el?.querySelector<HTMLElement>('[data-dd-item]:not([data-disabled])'))?.focus()
  }, [p.open, p.pos, p.panelRef])
  useEffect(() => { if (!p.open) focused.current = false }, [p.open])

  if (!p.mounted) return null
  return createPortal(
    <div
      ref={p.panelRef}
      role={role}
      aria-label={label}
      tabIndex={-1}
      data-state={p.open ? 'open' : 'closed'}
      data-side={p.pos?.side || 'bottom'}
      onKeyDown={(e) => onPanelKeys(e, p.close)}
      style={{
        position: 'fixed', top: p.pos?.top ?? -9999, left: p.pos?.left ?? -9999, minWidth: p.pos?.minWidth,
        maxHeight: p.pos?.maxHeight, visibility: p.pos ? 'visible' : 'hidden', zIndex: 70,
        transformOrigin: p.pos?.side === 'top' ? 'bottom' : 'top',
      }}
      className={cx(
        // hlm-dropdown-menu / hlm-select-content
        'dd no-scrollbar flex flex-col overflow-x-hidden overflow-y-auto rounded-lg border border-line-strong bg-popover p-1 text-foreground shadow-overlay outline-none',
        className,
      )}
    >
      {children}
    </div>,
    document.body,
  )
}

/* ---------- Dropdown menu ---------- */

interface TriggerProps {
  ref: Ref<HTMLButtonElement>
  type: 'button'
  'aria-haspopup': 'menu' | 'listbox'
  'aria-expanded': boolean
  'aria-controls'?: string
  onClick: () => void
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void
}

const MenuCtx = createContext<{ close: (focus?: boolean) => void } | null>(null)

/** hlm-dropdown-menu: a trigger (rendered by you) and a menu of items. */
export function Menu({ trigger, children, align = 'start', className = 'min-w-[168px]', label }: {
  trigger: (props: TriggerProps) => ReactNode; children: ReactNode; align?: Align; className?: string; label?: string
}) {
  const p = usePopover(align, false, 10000)
  const id = useId()
  return (
    <MenuCtx.Provider value={{ close: p.close }}>
      {trigger({
        ref: p.triggerRef,
        type: 'button',
        'aria-haspopup': 'menu',
        'aria-expanded': p.open,
        'aria-controls': p.open ? id : undefined,
        onClick: () => p.setOpen((o) => !o),
        onKeyDown: (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); p.setOpen(true) } },
      })}
      <Panel p={p} role="menu" label={label} className={className}>{children}</Panel>
    </MenuCtx.Provider>
  )
}

/** hlm-dropdown-menu-item */
export function MenuItem({ children, onSelect, icon, variant, disabled, className, ...rest }: {
  children: ReactNode; onSelect?: () => void; icon?: ReactNode; variant?: 'destructive'; disabled?: boolean; className?: string
} & Omit<HTMLAttributes<HTMLButtonElement>, 'onSelect'>) {
  const ctx = useContext(MenuCtx)
  return (
    <button
      type="button"
      role="menuitem"
      data-dd-item=""
      data-variant={variant}
      data-disabled={disabled ? '' : undefined}
      disabled={disabled}
      tabIndex={-1}
      onClick={() => { onSelect?.(); ctx?.close() }}
      className={cx(
        'relative flex w-full cursor-default items-center gap-2 rounded-md px-2 py-2 text-left text-[13px] leading-none text-foreground outline-hidden select-none',
        'transition-colors duration-150 ease-power3-out hover:bg-overlay/6 focus:bg-overlay/6',
        'data-[variant=destructive]:text-[var(--tag-red-text)] data-[variant=destructive]:hover:bg-[var(--tag-red-bg)] data-[variant=destructive]:focus:bg-[var(--tag-red-bg)]',
        'data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:shrink-0',
        className,
      )}
      {...rest}
    >
      {icon && <span className={cx('grid size-4 place-items-center [&_svg]:size-4', variant ? '' : 'text-subtle')}>{icon}</span>}
      {children}
    </button>
  )
}

/** hlm-dropdown-menu-label */
export function MenuLabel({ children }: { children: ReactNode }) {
  return <span className="block px-2 pt-2 pb-1.5 text-[11px] leading-none font-normal text-subtle">{children}</span>
}

/** hlm-dropdown-menu-separator */
export function MenuSeparator() {
  return <span role="separator" className="-mx-1 my-1 block h-px bg-line-strong" />
}

/* ---------- Select ---------- */

export interface Option<T extends string> { value: T; label: string; hint?: string }

/**
 * hlm-select. `variant="field"` is the bordered form trigger (hlm-select-trigger);
 * `variant="chip"` is the secondary button trigger KEBS uses for filters and period menus.
 * The chosen option carries the KEBS status dot.
 */
export function Select<T extends string>({
  value, onChange, options, label, variant = 'field', size = 'default', active, icon, className, align = 'start', placeholder, short, sheet, multiple,
}: {
  value: T; onChange: (v: T) => void; options: Option<T>[]; label: string
  variant?: 'field' | 'chip'; size?: 'default' | 'sm'; active?: boolean; icon?: ReactNode; className?: string; align?: Align; placeholder?: string
  /** Chip shows its label ("City") until a choice is made, then the choice ("Bengaluru"). */
  short?: boolean
  /** Phones: open the choices as a bottom sheet instead of a popover. */
  sheet?: boolean
  /** Tick several choices; the value is them joined with commas, 'any' when none. */
  multiple?: boolean
}) {
  const p = usePopover(align, variant === 'field')
  const id = useId()
  const chosen = multiple ? value.split(',').filter((v) => v && v !== 'any') : []
  const current = multiple ? (chosen.length > 1 ? undefined : options.find((o) => o.value === (chosen[0] ?? 'any'))) : options.find((o) => o.value === value)
  const isOn = (v: string) => (multiple ? (v === 'any' ? !chosen.length : chosen.includes(v)) : v === value)
  const toggle = (v: string) => {
    if (v === 'any') return onChange('any' as T)
    const next = chosen.includes(v) ? chosen.filter((x) => x !== v) : [...chosen, v]
    onChange((next.join(',') || 'any') as T)
  }
  const pick = (v: T) => { if (multiple) toggle(v); else { onChange(v); p.close() } }
  // Chip text: the label until something is picked, then the choice, or "City · 2" for several.
  const chipText = multiple && chosen.length > 1 ? `${label} · ${chosen.length}` : short && !active ? label : current?.label || placeholder
  const [sheetOpen, setSheetOpen] = useState(false)

  const trigger = variant === 'field'
    ? cx(
        'flex w-fit items-center justify-between gap-1.5 rounded-lg border border-line-strong bg-secondary ps-2.5 pe-2 text-sm whitespace-nowrap outline-none',
        'transition-[border-color,box-shadow] duration-150 ease-power3-out focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'h-8' : 'h-9',
        !current && 'text-subtle',
      )
    : cx(
        'inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md text-[13px] leading-none font-medium whitespace-nowrap',
        'transition-[background-color,color,box-shadow] duration-150 ease-power3-out focus-visible:ring-2 focus-visible:ring-ring/60 outline-none',
        size === 'sm' ? 'h-[30px] px-2.5' : 'h-8 px-3',
        active ? 'bg-primary-soft text-primary shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--primary)_45%,transparent)]' : 'bg-secondary text-secondary-foreground shadow-raised hover:bg-muted aria-expanded:bg-muted',
      )

  return (
    <>
      <button
        ref={p.triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={p.open}
        data-active={variant === 'chip' ? !!active : undefined}
        aria-controls={p.open ? id : undefined}
        aria-label={`${label}: ${multiple && chosen.length > 1 ? `${chosen.length} chosen` : current?.label || placeholder || 'none'}`}
        onClick={() => (sheet ? setSheetOpen(true) : p.setOpen((o) => !o))}
        onKeyDown={(e) => { if (!sheet && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); p.setOpen(true) } }}
        className={cx(trigger, className)}
      >
        {icon && <span className={cx('grid [&_svg]:size-3.5', active ? '' : 'text-subtle')}>{icon}</span>}
        <span className="line-clamp-1">{chipText}</span>
        <ChevronDown className={cx('size-3.5 shrink-0 transition-transform duration-200 ease-power3-out', variant === 'field' ? 'ms-auto text-muted-foreground' : active ? '' : 'text-subtle', p.open && 'rotate-180')} />
      </button>
      {sheetOpen && (
        <Sheet
          title={label}
          onClose={() => setSheetOpen(false)}
          footer={multiple ? (close) => (<>
            <button type="button" className="btn btn-outline h-12 flex-1 rounded-xl text-[15px]" onClick={() => onChange('any' as T)} disabled={!chosen.length}>Clear</button>
            <button type="button" className="btn btn-primary h-12 flex-[2] rounded-xl text-[15px]" onClick={close}>Done</button>
          </>) : undefined}
        >
          <div role={multiple ? 'group' : 'radiogroup'} aria-label={label} className="pb-2">
            {options.filter((o) => !(multiple && o.value === 'any')).map((o) => (
              <SheetOption key={o.value} multi={multiple} label={o.label} hint={o.hint} selected={isOn(o.value)} onSelect={() => (multiple ? toggle(o.value) : (onChange(o.value), setSheetOpen(false)))} />
            ))}
          </div>
        </Sheet>
      )}
      <Panel p={p} role="listbox" label={label} className="min-w-36">
        {options.map((o) => {
          const sel = isOn(o.value)
          return (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={sel}
              data-dd-item=""
              data-state={sel ? 'checked' : 'unchecked'}
              tabIndex={-1}
              onClick={() => pick(o.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(o.value) } }}
              className={cx(
                // hlm-select-item
                'relative flex w-full cursor-default items-center gap-2 rounded-md py-2 ps-6 pe-2 text-left text-[13px] leading-none text-soft outline-hidden select-none',
                'transition-colors duration-150 ease-power3-out hover:bg-overlay/6 hover:text-foreground focus:bg-overlay/6 focus:text-foreground data-[state=checked]:text-foreground',
              )}
            >
              {sel && <span className="absolute start-2.5 top-1/2 block size-1.5 -translate-y-1/2 rounded-full bg-status" aria-hidden="true" />}
              <span className="flex-1">{o.label}</span>
              {o.hint && <span className="ms-auto text-[11px] text-subtle">{o.hint}</span>}
            </button>
          )
        })}
      </Panel>
    </>
  )
}
