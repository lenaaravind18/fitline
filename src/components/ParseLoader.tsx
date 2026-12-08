import { Check } from './icons'
import { useEffect, useState } from 'react'

export const PARSE_STAGES = ['Opening your file', 'Reading the text', 'Finding your skills', 'Working out your experience']
/** How long each stage shows. The caller keeps the loader up for at least all of them. */
export const STAGE_MS = 550

/** Resume being scanned, with the parsing stages ticking off underneath. */
export function ParseLoader({ fileName }: { fileName?: string }) {
  const [stage, setStage] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setStage((s) => Math.min(s + 1, PARSE_STAGES.length - 1)), STAGE_MS)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="mt-5 rounded-lg border border-input bg-background/40 px-5 py-6" role="status" aria-live="polite">
      <div className="flex items-center gap-4">
        <div className="relative h-[76px] w-[60px] shrink-0 overflow-hidden rounded-[6px] border border-input bg-card" aria-hidden="true">
          <div className="space-y-[5px] p-2">
            <div className="h-[5px] w-[60%] rounded-full bg-[var(--faint)]" />
            <div className="h-[3px] w-[40%] rounded-full bg-[var(--faint)] opacity-60" />
            {[90, 75, 85, 60, 80, 70, 50].map((w, i) => (
              <div key={i} className="h-[3px] rounded-full bg-[var(--faint)] opacity-60" style={{ width: `${w}%` }} />
            ))}
          </div>
          <div className="scan-line pointer-events-none absolute inset-x-0 top-0 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[14px] font-medium">Reading your resume</p>
          {fileName && <p className="truncate text-[12.5px] text-muted-foreground">{fileName}</p>}
        </div>
      </div>

      <ol className="mt-5 space-y-2.5">
        {PARSE_STAGES.map((label, i) => {
          const done = i < stage
          const active = i === stage
          return (
            <li key={label} className={`flex items-center gap-2.5 text-[13px] transition-colors duration-300 ${done ? 'text-soft' : active ? 'font-medium text-foreground' : 'text-faint'}`}>
              <span className="grid size-4 shrink-0 place-items-center" aria-hidden="true">
                {done ? (
                  <Check className="size-3.5 text-success" />
                ) : active ? (
                  <span className="size-3.5 animate-spin rounded-full border-[1.5px] border-[var(--faint)] border-t-primary" />
                ) : (
                  <span className="size-1.5 rounded-full bg-[var(--faint)]" />
                )}
              </span>
              {label}
            </li>
          )
        })}
      </ol>
      <div className="mt-5 h-[3px] overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out" style={{ width: `${((stage + 1) / PARSE_STAGES.length) * 92}%` }} />
      </div>
    </div>
  )
}
