// Loading placeholders shaped like the content they stand in for.
// Every bone shares one light sweep (see .skeleton in index.css), so a page shimmers as one surface.
import type { CSSProperties, ReactNode } from 'react'

export function Bone({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden="true" className={`skeleton block ${className}`} style={style} />
}

/** A fit ring: a donut, not a dot. */
export function RingBone({ size, stroke = 5 }: { size: number; stroke?: number }) {
  const hole = `radial-gradient(circle, transparent ${size / 2 - stroke - 0.5}px, #000 ${size / 2 - stroke}px)`
  return <Bone className="shrink-0 rounded-full" style={{ width: size, height: size, WebkitMask: hole, mask: hole }} />
}

function Loading({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

// Widths vary per item so a list doesn't look stamped out.
const pick = <T,>(arr: T[], i: number) => arr[i % arr.length]

/** The home feed card (JobPost). */
export function PostSkeleton({ i = 0 }: { i?: number }) {
  return (
    <div className="card m-flat overflow-hidden" aria-hidden="true">
      <div className="flex items-start gap-3 p-4 pb-3">
        <Bone className="size-12 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1 pt-0.5">
          {i < 3 && <Bone className="mb-2 h-2.5 w-16" />}
          <Bone className="h-4" style={{ width: pick(['78%', '64%', '86%'], i) }} />
          {i % 2 === 0 && <Bone className="mt-1.5 h-4" style={{ width: pick(['42%', '36%'], i) }} />}
          <Bone className="mt-2.5 h-3" style={{ width: pick(['34%', '28%', '40%'], i) }} />
          <Bone className="mt-2 h-3" style={{ width: pick(['46%', '52%', '38%'], i) }} />
        </div>
        <RingBone size={56} />
      </div>
      <div className="px-4 pb-3">
        <Bone className="h-3.5" style={{ width: pick(['88%', '72%', '80%'], i) }} />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {pick([[72, 96, 58, 84, 66], [88, 64, 92, 54], [60, 80, 70, 90, 52, 74]], i).map((w, j) => (
            <Bone key={j} className="h-[22px] rounded-full" style={{ width: w }} />
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-border px-3 py-2.5">
        <Bone className="h-5 w-16" />
        <Bone className="h-5 w-24" />
        <Bone className="ml-auto h-7 w-24 rounded-full" />
      </div>
    </div>
  )
}

export function FeedSkeleton({ count = 3 }: { count?: number }) {
  return (
    <Loading label="Loading your matches" className="space-y-2 md:space-y-3">
      {Array.from({ length: count }, (_, i) => <PostSkeleton key={i} i={i} />)}
    </Loading>
  )
}

/** A row in the Jobs list (JobRow). */
export function RowSkeleton({ i = 0 }: { i?: number }) {
  return (
    <div className="flex items-start gap-3 border-b border-border px-4 py-3.5" aria-hidden="true">
      <Bone className="size-10 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1 pt-0.5">
        <Bone className="h-3.5" style={{ width: pick(['82%', '68%', '90%', '74%'], i) }} />
        {i % 3 === 0 && <Bone className="mt-1.5 h-3.5" style={{ width: '40%' }} />}
        <Bone className="mt-2 h-3" style={{ width: pick(['36%', '28%', '44%'], i) }} />
        <Bone className="mt-1.5 h-3" style={{ width: pick(['50%', '42%', '58%'], i) }} />
        <Bone className="mt-2.5 h-2.5" style={{ width: pick(['32%', '40%', '26%'], i) }} />
      </div>
      <RingBone size={42} stroke={4} />
    </div>
  )
}

export function RowsSkeleton({ count = 7 }: { count?: number }) {
  return (
    <Loading label="Loading roles">
      {Array.from({ length: count }, (_, i) => <RowSkeleton key={i} i={i} />)}
    </Loading>
  )
}

/** "About the job": paragraphs, a subheading and a bullet list. */
export function DescriptionSkeleton() {
  return (
    <Loading label="Loading the job description" className="space-y-5">
      <div className="space-y-2">
        {['100%', '96%', '98%', '58%'].map((w, i) => <Bone key={i} className="h-3.5" style={{ width: w }} />)}
      </div>
      <div>
        <Bone className="mb-3 h-4 w-40" />
        <div className="space-y-2.5">
          {['84%', '72%', '90%', '64%', '78%'].map((w, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <Bone className="size-1.5 shrink-0 rounded-full" />
              <Bone className="h-3.5" style={{ width: w }} />
            </div>
          ))}
        </div>
      </div>
      <div>
        <Bone className="mb-3 h-4 w-32" />
        <div className="space-y-2">
          {['97%', '92%', '45%'].map((w, i) => <Bone key={i} className="h-3.5" style={{ width: w }} />)}
        </div>
      </div>
    </Loading>
  )
}

/** The job detail pane (JobDetail), used while the feed is still loading. */
export function DetailSkeleton() {
  return (
    <Loading label="Loading this role">
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Bone className="size-14 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 pt-0.5">
            <Bone className="h-3.5 w-24" />
            <Bone className="mt-2 h-6 w-3/4" />
            <Bone className="mt-2 h-3 w-40" />
          </div>
        </div>
        <div className="mt-5 space-y-2.5">
          {['44%', '30%', '38%', '62%'].map((w, i) => (
            <div key={i} className="flex items-center gap-2">
              <Bone className="size-4 shrink-0 rounded" />
              <Bone className="h-3" style={{ width: w }} />
            </div>
          ))}
        </div>
        <div className="mt-5 flex gap-2">
          <Bone className="h-9 w-48 rounded-full" />
          <Bone className="h-9 w-20 rounded-full" />
        </div>
      </div>
      <div className="mx-4 mb-5 rounded-xl border border-border p-4 sm:mx-5">
        <div className="mb-4 flex items-center gap-4">
          <RingBone size={72} stroke={6} />
          <div className="flex-1 space-y-2">
            <Bone className="h-3 w-24" />
            <Bone className="h-4 w-32" />
            <Bone className="h-3 w-48" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2">
              <div className="flex justify-between"><Bone className="h-3 w-16" /><Bone className="h-3 w-8" /></div>
              <Bone className="h-2 w-full rounded-full" />
            </div>
          ))}
        </div>
        <div className="mt-4 space-y-2">
          {['58%', '44%', '50%'].map((w, i) => <Bone key={i} className="h-3" style={{ width: w }} />)}
        </div>
      </div>
      <div className="border-t border-border p-4 sm:p-5">
        <Bone className="mb-4 h-5 w-32" />
        <DescriptionSkeleton />
      </div>
    </Loading>
  )
}

/** Right-rail cards on Home ("Skills that lift your matches", "Hiring for people like you"). */
export function SideListSkeleton({ variant }: { variant: 'skills' | 'companies' }) {
  return (
    <Loading label="Loading" className="card p-4">
      <Bone className="mb-2 h-4 w-3/5" />
      {variant === 'skills' && <Bone className="mb-4 h-3 w-full" />}
      <div className={variant === 'skills' ? 'space-y-3.5' : 'mt-3 space-y-3'}>
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-2.5">
            {variant === 'companies' && <Bone className="size-9 shrink-0 rounded-lg" />}
            <div className="min-w-0 flex-1 space-y-1.5">
              <Bone className="h-3.5" style={{ width: pick(['48%', '62%', '40%', '56%', '44%'], i) }} />
              <Bone className="h-2.5" style={{ width: pick(['64%', '52%', '70%'], i) }} />
            </div>
            {variant === 'skills' && <Bone className="h-7 w-[84px] rounded-full" />}
          </div>
        ))}
      </div>
    </Loading>
  )
}

/** A number that hasn't arrived yet (match counts). */
export function NumberBone({ className = 'h-4 w-7' }: { className?: string }) {
  return <Bone className={`inline-block align-middle ${className}`} />
}
