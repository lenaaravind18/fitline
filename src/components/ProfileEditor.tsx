import { Plus, X } from './icons'
import { useState } from 'react'
import type { Profile } from '../lib/parse'
import { canonicalRole, searchRoles, suggestRoles } from '../lib/roles'
import { searchSkills, SKILL_BY_NAME, SKILLS_BY_CATEGORY, type SkillCategory } from '../lib/skills'

const REGIONS: Profile['regions'][number][] = ['India', 'Remote', 'Anywhere']
const NOTICE = ['Immediate', '15 days', '30 days', '60 days', '90 days']

export function ProfileEditor({ value, onChange }: { value: Profile; onChange: (p: Profile) => void }) {
  const [q, setQ] = useState('')
  const [browse, setBrowse] = useState(false)
  const cats = [...SKILLS_BY_CATEGORY.keys()]
  const [cat, setCat] = useState<SkillCategory>(cats.includes('Design') ? 'Design' : cats[0])
  const toggle = (s: string) => set('skills', value.skills.includes(s) ? value.skills.filter((x) => x !== s) : [...value.skills, s])
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => onChange({ ...value, [k]: v })
  const suggestions = searchSkills(q, value.skills)
  const byCat = new Map<string, string[]>()
  for (const s of value.skills) {
    const c = SKILL_BY_NAME.get(s)?.category || 'Other'
    byCat.set(c, [...(byCat.get(c) || []), s])
  }
  const add = (s: string) => {
    if (!value.skills.includes(s)) set('skills', [...value.skills, s])
    setQ('')
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" id="pf-name">
          <input id="pf-name" className="input" value={value.name} onChange={(e) => set('name', e.target.value)} />
        </Field>
        <Field label="Main role you want" id="pf-role" hint="Your best fit, e.g. UI/UX Designer">
          <RoleInput id="pf-role" value={value.targetRole} onChange={(v) => set('targetRole', v)} taken={value.roles || []} placeholder="e.g. Product Designer" />
        </Field>
        <Field label="Years of experience" id="pf-years" hint="Full-time work, internships count as part">
          <input id="pf-years" type="number" min={0} max={45} step={0.5} className="input" value={value.years} onChange={(e) => set('years', Math.max(0, +e.target.value || 0))} />
        </Field>
        <Field label="City" id="pf-city">
          <input id="pf-city" className="input" value={value.location} onChange={(e) => set('location', e.target.value)} placeholder="e.g. Bengaluru" />
        </Field>
      </div>

      <RolesField value={value} onChange={(roles) => set('roles', roles)} />

      <div>
        <p className="mb-1.5 text-[13px] font-semibold">Where you want to work</p>
        <div className="flex flex-wrap gap-2">
          {REGIONS.map((r) => {
            const on = value.regions.includes(r)
            return (
              <button
                key={r}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  if (r === 'Anywhere') return set('regions', on ? ['India'] : ['Anywhere'])
                  const next = on ? value.regions.filter((x) => x !== r) : [...value.regions.filter((x) => x !== 'Anywhere'), r]
                  set('regions', next.length ? next : ['Anywhere'])
                }}
                className="m-choice"
              >
                {r === 'India' ? 'In India' : r === 'Remote' ? 'Remote' : 'Anywhere in the world'}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Current CTC (LPA)" id="pf-ctc" hint="Roles that say they pay less get a flag">
          <input id="pf-ctc" type="number" inputMode="decimal" min={0} max={300} step={0.5} className="input" value={value.ctc ?? ''} placeholder="e.g. 9" onChange={(e) => set('ctc', e.target.value === '' ? undefined : Math.max(0, +e.target.value))} />
        </Field>
        <Field label="Lowest pay you'd accept (LPA)" id="pf-minpay" hint="Roles that say they pay less are left out">
          <input id="pf-minpay" type="number" inputMode="decimal" min={0} max={300} step={0.5} className="input" value={value.minPay ?? ''} placeholder="Optional" onChange={(e) => set('minPay', e.target.value === '' ? undefined : Math.max(0, +e.target.value))} />
        </Field>
      </div>

      <div>
        <p className="mb-1.5 text-[13px] font-semibold">Notice period</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Notice period">
          {NOTICE.map((n) => (
            <button key={n} type="button" aria-pressed={value.notice === n} onClick={() => set('notice', value.notice === n ? undefined : n)} className="m-choice">{n}</button>
          ))}
        </div>
        <p className="mt-1 text-[12px] text-muted-foreground">Roles that want immediate joiners get a flag. Pay and notice also fill application forms, and stay on this device.</p>
      </div>

      <div>
        <p className="mb-1.5 text-[13px] font-semibold">Alert me about roles at or above <span className="font-mono text-primary">{value.minFit}%</span> fit</p>
        <input type="range" min={40} max={90} step={5} value={value.minFit} onChange={(e) => set('minFit', +e.target.value)} className="w-full accent-[var(--primary)]" aria-label="Minimum fit for alerts" />
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <p className="text-[13px] font-semibold">Skills <span className="font-normal text-muted-foreground">({value.skills.length})</span></p>
          <p className="text-[12px] text-muted-foreground">Remove anything wrong, add anything we missed</p>
        </div>
        <div className="relative mb-3">
          <input
            className="input"
            placeholder="Add a skill, e.g. Figma, Claude, Cursor"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                // A skill we don't know yet is still the user's to add.
                const typed = q.trim().replace(/\s+/g, ' ').slice(0, 40)
                if (suggestions[0]) add(suggestions[0].name)
                else if (typed) add(typed)
              }
            }}
            aria-label="Add a skill"
          />
          {suggestions.length > 0 && (
            <div className="absolute inset-x-0 top-full z-10 mt-1 rounded-lg bg-popover p-1 shadow-overlay">
              {suggestions.map((s) => (
                <button key={s.name} type="button" onClick={() => add(s.name)} className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[13.5px] hover:bg-muted">
                  <span className="flex items-center gap-2"><Plus className="size-3.5 text-muted-foreground" />{s.name}</span>
                  <span className="text-[12px] text-muted-foreground">{s.category}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="button" className="mb-3 text-[13px] font-semibold text-primary hover:underline" aria-expanded={browse} onClick={() => setBrowse((b) => !b)}>
          {browse ? 'Hide the skill list' : 'Browse all skills, AI tools included'}
        </button>
        {browse && (
          <div className="mb-4 rounded-xl border border-border bg-background/60 p-3">
            <div className="no-scrollbar -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1" role="tablist" aria-label="Skill groups">
              {cats.map((c) => {
                const have = (SKILLS_BY_CATEGORY.get(c) || []).filter((s) => value.skills.includes(s)).length
                return (
                  <button key={c} type="button" role="tab" aria-selected={cat === c} onClick={() => setCat(c)} className={`btn btn-sm shrink-0 !h-8 ${cat === c ? 'btn-primary' : 'btn-outline'}`}>
                    {c}{have > 0 && <span className="opacity-75"> · {have}</span>}
                  </button>
                )
              })}
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${cat} skills`}>
              {(SKILLS_BY_CATEGORY.get(cat) || []).map((s) => {
                const on = value.skills.includes(s)
                return (
                  <button key={s} type="button" aria-pressed={on} onClick={() => toggle(s)} className={`tag ${on ? 'tag-green' : 'tag-neutral hover:border-primary'}`}>
                    {on ? <X className="size-3" /> : <Plus className="size-3" />}{s}
                  </button>
                )
              })}
            </div>
            <p className="mt-2 text-[12px] text-muted-foreground">Tap to add or remove. Your match scores update as you go.</p>
          </div>
        )}
        {value.skills.length === 0 && <p className="text-[13px] text-muted-foreground">No skills yet. Add a few so we can match you.</p>}
        <div className="space-y-3">
          {[...byCat.entries()].map(([cat, list]) => (
            <div key={cat}>
              <p className="mb-1.5 text-[12.5px] font-medium text-muted-foreground">{cat}</p>
              <div className="flex flex-wrap gap-1.5">
                {list.map((s) => (
                  <span key={s} className="tag tag-neutral !pr-1">
                    {s}
                    <button type="button" onClick={() => set('skills', value.skills.filter((x) => x !== s))} className="grid size-4 place-items-center rounded-full hover:bg-muted-hover" aria-label={`Remove ${s}`}>
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Field({ label, id, hint, children }: { label: string; id: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[12px] text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** A title field that suggests real job titles as you type. Picking one fills in the proper name ("ux designer" → "UX Designer"). */
function RoleInput({ id, value, onChange, taken, placeholder }: { id: string; value: string; onChange: (v: string) => void; taken: string[]; placeholder: string }) {
  const [open, setOpen] = useState(false)
  const hits = open ? searchRoles(value, taken, 5).filter((r) => r !== value) : []
  return (
    <div className="relative">
      <input
        id={id}
        className="input"
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onBlur={() => { setTimeout(() => setOpen(false), 120); const c = canonicalRole(value); if (c && c !== value) onChange(c) }}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={hits.length > 0}
        aria-controls={`${id}-list`}
      />
      {hits.length > 0 && (
        <ul id={`${id}-list`} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl bg-popover p-1 shadow-overlay">
          {hits.map((r) => (
            <li key={r} role="option" aria-selected={false}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(r); setOpen(false) }} className="flex h-11 w-full items-center rounded-lg px-3 text-left text-[15px] font-medium hover:bg-muted">{r}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Extra roles the user would take, picked from real job titles. Jobs for any of them rank as their kind of role across the app. */
function RolesField({ value, onChange }: { value: Profile; onChange: (roles: string[]) => void }) {
  const [text, setText] = useState('')
  const roles = value.roles || []
  const taken = [value.targetRole, ...roles]
  const add = (role: string) => {
    if (!taken.some((t) => t.toLowerCase() === role.toLowerCase())) onChange([...roles, role])
    setText('')
  }
  const remove = (r: string) => onChange(roles.filter((x) => x !== r))
  const hits = searchRoles(text, taken, 6)
  const ideas = suggestRoles(value.targetRole, taken, 8)
  return (
    <div>
      <label htmlFor="pf-more-roles" className="block text-[13px] font-semibold">Also show me jobs for</label>
      <p className="mb-2 text-[12.5px] text-muted-foreground">Add every kind of role you'd take. Jobs for any of them count as your matches.</p>
      {roles.length > 0 && (
        <ul className="mb-2.5 flex flex-wrap gap-2" aria-label="Your extra roles">
          {roles.map((r) => {
            // Saved before titles were checked: flag anything that isn't a real job title.
            const known = !!canonicalRole(r)
            return (
              <li key={r} title={known ? undefined : 'Not a job title we know. Remove it and pick one from the list.'} className={`inline-flex h-9 items-center gap-1 rounded-full ps-3.5 pe-1 text-[14px] font-semibold ${known ? 'bg-primary-soft text-primary' : 'bg-[#fef2f2] text-[#b42318] shadow-[inset_0_0_0_1px_#fbd5d5]'}`}>
                {known ? canonicalRole(r) : `${r} ?`}
                <button type="button" onClick={() => remove(r)} aria-label={`Remove ${r}`} className="grid size-7 place-items-center rounded-full hover:bg-black/5"><X className="size-3.5" /></button>
              </li>
            )
          })}
        </ul>
      )}
      <div className="relative">
        <input
          id="pf-more-roles"
          className="input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (hits[0]) add(hits[0]) } }}
          placeholder="Search job titles, e.g. Product Designer"
          autoComplete="off"
          enterKeyHint="done"
          role="combobox"
          aria-expanded={!!text.trim()}
          aria-controls="pf-more-roles-list"
        />
        {text.trim() && (
          <ul id="pf-more-roles-list" role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl bg-popover p-1 shadow-overlay">
            {hits.length ? hits.map((r) => (
              <li key={r} role="option" aria-selected={false}>
                <button type="button" onClick={() => add(r)} className="flex h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-[15px] font-medium hover:bg-muted"><Plus className="size-4 text-muted-foreground" />{r}</button>
              </li>
            )) : <li className="px-3 py-3 text-[14px] text-muted-foreground">No job title matches “{text.trim()}”. Try a shorter word, like “design” or “analyst”.</li>}
          </ul>
        )}
      </div>
      {ideas.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2" aria-label="Suggested roles">
          {ideas.map((r) => (
            <button key={r} type="button" onClick={() => add(r)} className="m-choice gap-1.5">
              <Plus className="size-3.5" />{r}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
