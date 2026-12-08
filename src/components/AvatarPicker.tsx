import { useRef, useState } from 'react'
import { COVERS, TINTS, photoFromFile, setAvatar, setCover, setPhoto, useAvatar, useCover, usePhoto } from '../lib/avatars'
import { Check } from './icons'
import { Sheet } from './Sheet'
import { Avatar, Monogram } from './ui'

/** Photo, monogram colour and cover, in one bottom sheet. Everything saves on tap and stays on this device. */
export function AvatarPicker({ name, onClose }: { name: string; onClose: () => void }) {
  const tint = useAvatar()
  const cover = useCover()
  const photo = usePhoto()
  const file = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')

  const onFile = async (f?: File) => {
    if (!f) return
    setError('')
    try { setPhoto(await photoFromFile(f)) } catch { setError('That picture could not be opened. Try a JPG or PNG.') }
  }

  const ring = (on: boolean) => (on ? 'shadow-[0_0_0_2px_var(--card),0_0_0_4px_var(--primary)]' : '')

  return (
    <Sheet title="Photo and cover" onClose={onClose} action={<button type="button" onClick={onClose} className="text-[16px] font-semibold text-primary">Done</button>}>
      <div className="px-3 pb-3">
        <div className="flex flex-col items-center pt-2 pb-5">
          <Avatar name={name} size={96} />
          <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn btn-primary" onClick={() => file.current?.click()}>{photo ? 'Change photo' : 'Add photo'}</button>
            {photo && <button type="button" className="btn btn-outline" onClick={() => setPhoto('')}>Remove</button>}
          </div>
          {error && <p className="mt-2 text-[13px] text-destructive" role="alert">{error}</p>}
          <p className="mt-2 text-[12px] text-muted-foreground">Your photo stays on this device.</p>
        </div>

        {!photo && (
          <section className="pb-5">
            <h3 className="mb-3 text-[13px] font-semibold text-muted-foreground">Initials colour</h3>
            <div className="grid grid-cols-8 gap-2" role="radiogroup" aria-label="Initials colour">
              {TINTS.map((t) => (
                <button key={t.id} type="button" role="radio" aria-checked={tint === t.id} aria-label={t.label} onClick={() => setAvatar(t.id)} className={`relative grid aspect-square place-items-center rounded-full transition-shadow ${ring(tint === t.id)}`}>
                  <Monogram name={name} size={36} tint={t.id} className="!size-full !text-[13px]" />
                  {tint === t.id && <span className="absolute -right-0.5 -bottom-0.5 grid size-4 place-items-center rounded-full border-2 border-card bg-primary text-primary-foreground"><Check className="size-2.5" /></span>}
                </button>
              ))}
            </div>
          </section>
        )}

        <section>
          <h3 className="mb-3 text-[13px] font-semibold text-muted-foreground">Cover</h3>
          <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Cover">
            {COVERS.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={cover === c.id} aria-label={c.label} onClick={() => setCover(c.id)} className={`h-14 rounded-xl transition-shadow ${ring(cover === c.id)}`} style={{ background: c.background }} />
            ))}
          </div>
        </section>
      </div>
    </Sheet>
  )
}
