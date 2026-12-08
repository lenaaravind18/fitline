// The user's picture: their own photo (kept on this device only) or a monogram of their initials.
import { useSyncExternalStore } from 'react'

/** Monogram colours: soft top-to-bottom gradients, like iOS Contacts. */
export interface Tint { id: string; label: string; background: string }
const grad = (a: string, b: string) => `linear-gradient(180deg, ${a} 0%, ${b} 100%)`
export const TINTS: Tint[] = [
  { id: 'graphite', label: 'Graphite', background: grad('#a5abb6', '#858a94') },
  { id: 'blue', label: 'Blue', background: grad('#5aa2ff', '#2f6fe4') },
  { id: 'teal', label: 'Teal', background: grad('#4cc9c0', '#1f9a93') },
  { id: 'green', label: 'Green', background: grad('#6bd48a', '#2fa55a') },
  { id: 'orange', label: 'Orange', background: grad('#ffb25c', '#f0802a') },
  { id: 'pink', label: 'Pink', background: grad('#ff8fb1', '#e2507f') },
  { id: 'purple', label: 'Purple', background: grad('#b08cff', '#7b55e6') },
  { id: 'brown', label: 'Brown', background: grad('#c9a27f', '#9a7250') },
]
/** Older builds saved cartoon ids here; anything unknown falls back to Blue. */
export const tintOf = (id: string) => TINTS.find((t) => t.id === id) || TINTS[1]

/** Square-crops and shrinks a picked image to 320px JPEG, small enough for localStorage. */
export async function photoFromFile(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = url })
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const c = document.createElement('canvas')
    c.width = c.height = 320
    c.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 320, 320)
    return c.toDataURL('image/jpeg', 0.86)
  } finally { URL.revokeObjectURL(url) }
}

// Profile cover: soft colour washes with light blobs, like a blurred photo of sky or sand.
export interface Cover { id: string; label: string; background: string }
const wash = (base: string, a: string, b: string, c: string) =>
  `radial-gradient(60% 120% at 12% 0%, ${a} 0%, transparent 60%), radial-gradient(55% 110% at 88% 10%, ${b} 0%, transparent 62%), radial-gradient(70% 90% at 55% 100%, ${c} 0%, transparent 70%), ${base}`
export const COVERS: Cover[] = [
  { id: 'sky', label: 'Sky', background: wash('#9cc8ee', '#e9f4ff', '#5f9fdc', '#cfe6fa') },
  { id: 'dawn', label: 'Dawn', background: wash('#ffc6a8', '#fff0e3', '#ff8a5c', '#ffd9c4') },
  { id: 'mint', label: 'Mint', background: wash('#a9e1c8', '#eefbf4', '#5cbf95', '#cdeedd') },
  { id: 'lilac', label: 'Lilac', background: wash('#c9bdf2', '#f3efff', '#8f7fe0', '#ded6fa') },
  { id: 'sand', label: 'Sand', background: wash('#e8d3b0', '#fbf4e8', '#c9a26b', '#f0e1c8') },
  { id: 'night', label: 'Night', background: wash('#2a3550', '#4a5f8f', '#141b2d', '#33406a') },
]
export const coverOf = (id: string) => COVERS.find((c) => c.id === id) || COVERS[0]

// Choices live on the device, next to the profile. fitline.avatar holds the monogram colour; fitline.photo the photo ('' = none).
const listeners = new Set<() => void>()
function choice(key: string, fallback: string) {
  const read = () => { try { return localStorage.getItem(key) || fallback } catch { return fallback } }
  const set = (id: string) => {
    try { localStorage.setItem(key, id) } catch { /* private mode: keep for this visit only */ }
    listeners.forEach((l) => l())
  }
  const use = () => useSyncExternalStore(
    (l) => { listeners.add(l); const onStorage = (e: StorageEvent) => e.key === key && l(); window.addEventListener('storage', onStorage); return () => { listeners.delete(l); window.removeEventListener('storage', onStorage) } },
    read,
    () => fallback,
  )
  return { set, use }
}

const avatarChoice = choice('fitline.avatar', 'blue')
export const setAvatar = avatarChoice.set
export const useAvatar = avatarChoice.use
const photoChoice = choice('fitline.photo', '')
export const setPhoto = (dataUrl: string) => { if (dataUrl) photoChoice.set(dataUrl); else { try { localStorage.removeItem('fitline.photo') } catch { /* ignore */ } listeners.forEach((l) => l()) } }
export const usePhoto = photoChoice.use
const coverChoice = choice('fitline.cover', 'sky')
export const setCover = coverChoice.set
export const useCover = coverChoice.use
