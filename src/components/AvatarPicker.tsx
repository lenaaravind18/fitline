import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AVATARS, COVERS, avatarUri, setAvatar, setCover, useAvatar, useCover, type AvatarGroup } from '../lib/avatars'
import { Check, X } from './icons'

const GROUPS: AvatarGroup[] = ['Men', 'Women', 'Sketch']

/** Pick a cartoon avatar or plain initials. Saves on tap; the choice shows everywhere at once. */
export function AvatarPicker({ name, onClose }: { name: string; onClose: () => void }) {
  const current = useAvatar()
  const cover = useCover()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || 'U'

  const Option = ({ id, label, children }: { id: string; label: string; children: React.ReactNode }) => {
    const on = current === id
    return (
      <button
        type="button"
        role="radio"
        aria-checked={on}
        aria-label={label}
        title={label}
        onClick={() => setAvatar(id)}
        className={`press relative grid aspect-square w-full place-items-center rounded-full transition-[box-shadow] duration-150 ${on ? 'shadow-[0_0_0_3px_var(--card),0_0_0_5px_var(--primary)]' : 'hover:shadow-[0_0_0_3px_var(--card),0_0_0_5px_var(--line-strong)]'}`}
      >
        {children}
        {on && <span className="absolute -right-0.5 -bottom-0.5 grid size-5 place-items-center rounded-full border-2 border-card bg-primary text-primary-foreground"><Check className="size-3" /></span>}
      </button>
    )
  }

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 md:items-center md:p-6" onClick={onClose} role="presentation">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="avatar-title"
        onClick={(e) => e.stopPropagation()}
        className="sheet-in max-h-[88dvh] w-full overflow-y-auto rounded-t-2xl bg-card pb-[env(safe-area-inset-bottom)] md:max-w-[520px] md:rounded-2xl md:border md:border-border"
      >
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-5 py-3.5">
          <div>
            <h2 id="avatar-title" className="text-[16px] font-bold">Avatar and cover</h2>
            <p className="text-[12.5px] text-muted-foreground">Saved on this device. Tap one to use it.</p>
          </div>
          <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Close"><X className="size-5" /></button>
        </header>
        <section className="px-5 pt-4">
          <h3 className="mb-2.5 text-[13px] font-semibold text-soft">Cover</h3>
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6" role="radiogroup" aria-label="Covers">
            {COVERS.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={cover === c.id}
                aria-label={c.label}
                title={c.label}
                onClick={() => setCover(c.id)}
                className={`press h-12 rounded-lg transition-[box-shadow] duration-150 ${cover === c.id ? 'shadow-[0_0_0_2px_var(--card),0_0_0_4px_var(--primary)]' : 'hover:shadow-[0_0_0_2px_var(--card),0_0_0_4px_var(--line-strong)]'}`}
                style={{ background: c.background }}
              />
            ))}
          </div>
        </section>
        <div className="space-y-5 px-5 py-4" role="radiogroup" aria-label="Avatars">
          {GROUPS.map((g) => (
            <section key={g}>
              <h3 className="mb-2.5 text-[13px] font-semibold text-soft">{g}</h3>
              <div className="grid grid-cols-4 gap-3 sm:gap-4">
                {AVATARS.filter((a) => a.group === g).map((a) => (
                  <Option key={a.id} id={a.id} label={a.label}>
                    <img src={avatarUri(a.id)} alt="" className="size-full rounded-full" draggable={false} />
                  </Option>
                ))}
              </div>
            </section>
          ))}
          <section>
            <h3 className="mb-2.5 text-[13px] font-semibold text-soft">Simple</h3>
            <div className="grid grid-cols-4 gap-3 sm:gap-4">
              <Option id="initials" label="Your initials">
                <span className="grid size-full place-items-center rounded-full bg-primary text-[20px] font-bold text-white">{initials}</span>
              </Option>
            </div>
          </section>
        </div>
        <div className="sticky bottom-0 border-t border-border bg-card px-5 py-3">
          <button type="button" onClick={onClose} className="btn btn-primary w-full">Done</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
