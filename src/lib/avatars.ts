// Cartoon avatars the user can pick, drawn on the device by DiceBear (no network, works offline).
// Avataaars by Pablo Stanley: free for personal and commercial use. Notionists by Zoish: CC0.
import { useSyncExternalStore } from 'react'
import { createAvatar } from '@dicebear/core'
import { avataaars, notionists } from '@dicebear/collection'

export type AvatarGroup = 'Men' | 'Women' | 'Sketch'
export interface AvatarPreset { id: string; group: AvatarGroup; label: string; make: () => string }

type Look = { top: string; hair: string; skin: string; beard?: string; clothes: string; shirt: string; bg: string; glasses?: string }

const cartoon = (l: Look) => () =>
  createAvatar(avataaars, {
    seed: l.top,
    top: [l.top as never],
    hairColor: [l.hair],
    skinColor: [l.skin],
    facialHair: l.beard ? [l.beard as never] : [],
    facialHairProbability: l.beard ? 100 : 0,
    facialHairColor: [l.hair],
    clothing: [l.clothes as never],
    clothesColor: [l.shirt],
    accessories: l.glasses ? [l.glasses as never] : [],
    accessoriesProbability: l.glasses ? 100 : 0,
    eyes: ['default'],
    eyebrows: ['defaultNatural'],
    mouth: ['smile'],
    backgroundColor: [l.bg],
    radius: 50,
  }).toString()

const sketch = (seed: string, bg: string) => () => createAvatar(notionists, { seed, backgroundColor: [bg], radius: 50 }).toString()

// Hair: 2c1b18 black, 4a312c dark brown, 724133 brown. Skin: 614335 deep, ae5d29 brown, d08b5b tan, edb98a light, ffdbb4 fair.
const MEN: [string, Look][] = [
  ['Side part, light beard', { top: 'theCaesarAndSidePart', hair: '2c1b18', skin: 'd08b5b', beard: 'beardLight', clothes: 'blazerAndShirt', shirt: '262e33', bg: 'ffd5c7' }],
  ['Waves, full beard', { top: 'shortWaved', hair: '2c1b18', skin: 'ae5d29', beard: 'beardMedium', clothes: 'blazerAndSweater', shirt: '3c4f5c', bg: 'c9e4f5' }],
  ['Short flat, clean shave', { top: 'shortFlat', hair: '4a312c', skin: 'edb98a', clothes: 'collarAndSweater', shirt: '5199e4', bg: 'd9f2e3' }],
  ['Curly, stubble', { top: 'shortCurly', hair: '2c1b18', skin: '614335', beard: 'beardLight', clothes: 'shirtCrewNeck', shirt: 'ff5c5c', bg: 'fde7b0' }],
  ['Caesar, glasses', { top: 'theCaesar', hair: '2c1b18', skin: 'd08b5b', beard: 'beardMedium', clothes: 'blazerAndShirt', shirt: '65c9ff', bg: 'e5dcfb', glasses: 'prescription02' }],
  ['Swept, majestic beard', { top: 'shortRound', hair: '724133', skin: 'ffdbb4', beard: 'beardMajestic', clothes: 'hoodie', shirt: '25557c', bg: 'ffe4ec' }],
  ['Side fade, moustache', { top: 'sides', hair: '2c1b18', skin: 'ae5d29', beard: 'moustacheFancy', clothes: 'shirtVNeck', shirt: 'a7ffc4', bg: 'dfeef9' }],
  ['Dreads, beard', { top: 'dreads01', hair: '2c1b18', skin: '614335', beard: 'beardMedium', clothes: 'graphicShirt', shirt: 'ffafb9', bg: 'f6e3c8' }],
]

const WOMEN: [string, Look][] = [
  ['Long straight', { top: 'straight01', hair: '2c1b18', skin: 'd08b5b', clothes: 'blazerAndShirt', shirt: '262e33', bg: 'ffd5c7' }],
  ['Bun', { top: 'bun', hair: '2c1b18', skin: 'ae5d29', clothes: 'collarAndSweater', shirt: 'ff488e', bg: 'e5dcfb' }],
  ['Bob, glasses', { top: 'bob', hair: '4a312c', skin: 'edb98a', clothes: 'shirtScoopNeck', shirt: '5199e4', bg: 'd9f2e3', glasses: 'round' }],
  ['Curly', { top: 'curly', hair: '2c1b18', skin: '614335', clothes: 'blazerAndSweater', shirt: 'ffffb1', bg: 'fde7b0' }],
]

export const AVATARS: AvatarPreset[] = [
  ...MEN.map(([label, l], i) => ({ id: `m${i + 1}`, group: 'Men' as const, label, make: cartoon(l) })),
  ...WOMEN.map(([label, l], i) => ({ id: `w${i + 1}`, group: 'Women' as const, label, make: cartoon(l) })),
  ...['Arjun', 'Kabir', 'Rohan', 'Meera'].map((seed, i) => ({ id: `s${i + 1}`, group: 'Sketch' as const, label: `Sketch ${i + 1}`, make: sketch(seed, ['ffe4d6', 'dceefb', 'e3f6e8', 'f1e6fb'][i]) })),
]

const uris = new Map<string, string>()
/** SVG as a data URI, built once per avatar. */
export function avatarUri(id: string): string | undefined {
  const preset = AVATARS.find((a) => a.id === id)
  if (!preset) return undefined
  let u = uris.get(id)
  if (!u) { u = `data:image/svg+xml;utf8,${encodeURIComponent(preset.make())}`; uris.set(id, u) }
  return u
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

// Choices live on the device, next to the profile. Avatar 'initials' means no picture.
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

export const DEFAULT_AVATAR = 'm1'
const avatarChoice = choice('fitline.avatar', DEFAULT_AVATAR)
export const setAvatar = avatarChoice.set
export const useAvatar = avatarChoice.use
const coverChoice = choice('fitline.cover', 'sky')
export const setCover = coverChoice.set
export const useCover = coverChoice.use
