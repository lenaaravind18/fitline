// Bottom-bar icons: Fluent Regular when idle, Filled when the tab is active, like the LinkedIn app.
import {
  AddSquare24Filled, AddSquare24Regular, Alert24Filled, Alert24Regular, BookmarkMultiple24Filled, BookmarkMultiple24Regular,
  Briefcase24Filled, Briefcase24Regular, Home24Filled, Home24Regular, Sparkle24Filled, Sparkle24Regular,
} from '@fluentui/react-icons'
import type { ComponentType } from 'react'

type P = { active?: boolean; className?: string }
type I = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
const pair = (Off: I, On: I) => ({ active, className }: P) => (active ? <On className={className} aria-hidden /> : <Off className={className} aria-hidden />)

export const HomeIcon = pair(Home24Regular, Home24Filled)
export const BriefcaseIcon = pair(Briefcase24Regular, Briefcase24Filled)
export const TrackerIcon = pair(BookmarkMultiple24Regular, BookmarkMultiple24Filled)
export const PlusSquareIcon = pair(AddSquare24Regular, AddSquare24Filled)
export const BellIcon = pair(Alert24Regular, Alert24Filled)
export const ScoutIcon = pair(Sparkle24Regular, Sparkle24Filled)
