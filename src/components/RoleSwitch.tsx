import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Edit } from './icons'
import { Sheet, SheetOption } from './Sheet'
import { useStore } from '../lib/store'
import { allRoles } from '../lib/parse'
import { forRole, pickedRoles, setRoleView, useRoleView } from '../lib/roles'

/** The roles picked right now; none picked means all of them. */
function usePicked() {
  const view = useRoleView()
  const { profile } = useStore()
  const roles = profile ? allRoles(profile) : []
  const picked = profile ? pickedRoles(profile, view) : []
  return { roles, picked: picked.length === roles.length ? [] : picked }
}

/** Which roles the lists show, as a title with a dropdown: "Jobs for Data Analyst ▾", "Jobs for Data Analyst +1 ▾". */
export function RoleTitle({ className = '', size = 22 }: { className?: string; size?: number }) {
  const [open, setOpen] = useState(false)
  const { profile } = useStore()
  const { roles, picked } = usePicked()
  if (!profile) return null
  const current = picked.length ? picked[0] : roles.length > 1 ? 'All my roles' : roles[0] || 'You'
  const more = picked.length > 1 ? picked.length - 1 : 0
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open} style={{ fontSize: size }} className={`group flex max-w-full items-baseline gap-1.5 text-left font-bold tracking-[-0.02em] ${className}`}>
        <span className="shrink-0">Jobs for</span>
        <span className="min-w-0 truncate text-primary">{current}</span>
        {more > 0 && <span className="shrink-0 text-primary">+{more}</span>}
        <ChevronDown className="size-5 shrink-0 translate-y-0.5 text-primary" />
      </button>
      {open && <RoleSheet onClose={() => setOpen(false)} />}
    </>
  )
}

/** Compact chip for filter rows: "All roles ▾", "Product Designer ▾", "Roles · 2 ▾". */
export function RoleChip({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false)
  const { profile } = useStore()
  const { roles, picked } = usePicked()
  if (!profile) return null
  const text = picked.length > 1 ? `Roles · ${picked.length}` : picked.length ? picked[0] : roles.length > 1 ? 'All roles' : 'Role'
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} data-active={picked.length > 0} aria-haspopup="dialog" className={`m-pill inline-flex h-[30px] shrink-0 items-center gap-1 rounded-md px-2.5 text-[13px] font-medium ${className}`}>
        <span className="max-w-[150px] truncate">{text}</span>
        <ChevronDown className="size-3.5 shrink-0" />
      </button>
      {open && <RoleSheet onClose={() => setOpen(false)} />}
    </>
  )
}

/** Bottom sheet: tick one or more of your roles, each with how many jobs it has. None ticked shows all of them. */
function RoleSheet({ onClose }: { onClose: () => void }) {
  const { profile, ranked } = useStore()
  const { roles, picked } = usePicked()
  const counts = useMemo(() => (profile ? Object.fromEntries(roles.map((r) => [r, forRole(ranked, profile, r).length])) : {}), [ranked, profile, roles.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = (next: string[]) => setRoleView(next.length && next.length < roles.length ? next.join('|') : 'all')
  // With nothing picked every role is ticked, so a tap unticks that one.
  const on = picked.length ? picked : roles
  const toggle = (r: string) => save(on.includes(r) ? on.filter((x) => x !== r) : [...on, r])
  const single = roles.length < 2
  return (
    <Sheet
      title="Show jobs for"
      onClose={onClose}
      footer={single ? undefined : (close) => (<>
        <button type="button" className="btn btn-outline h-12 flex-1 rounded-xl text-[15px]" onClick={() => save([])} disabled={!picked.length}>All roles</button>
        <button type="button" className="btn btn-primary h-12 flex-[2] rounded-xl text-[15px]" onClick={close}>Done</button>
      </>)}
    >
      <div role="group" aria-label="Show jobs for" className="pb-1">
        {roles.map((r) => <SheetOption key={r} multi={!single} label={r} hint={`${counts[r] ?? 0}`} selected={single || on.includes(r)} onSelect={() => (single ? onClose() : toggle(r))} />)}
      </div>
      <Link to="/profile" onClick={onClose} className="mx-3 mt-1 mb-2 flex h-12 items-center justify-center gap-2 rounded-xl text-[15px] font-semibold text-primary active:bg-muted">
        <Edit className="size-4" />Add or edit roles
      </Link>
    </Sheet>
  )
}
