// Flags on a job card, from your own details: experience stretch, pay below your CTC, immediate joiners, a company you've applied to.
import { useAnswers } from './apply'
import type { Job } from './jobs'
import { appliedAt, ctcLpa, isStretch, lpa, noticeDays, paysBelow } from './screen'
import { useStore } from './store'

export interface Flag { label: string; tone: 'amber' | 'neutral'; why: string }

/** What to know before applying, from your own details: a stretch on experience, pay below your CTC, a company you've applied to. */
export function useFlags(job: Job): Flag[] {
  const { profile, tracked } = useStore()
  const { currentSalary, noticePeriod } = useAnswers()
  const out: Flag[] = []
  if (!profile) return out
  if (isStretch(job, profile.years)) out.push({ label: 'Stretch', tone: 'amber', why: `Asks for ${job.expMin}+ years; you have about ${Math.round(profile.years)}` })
  const ctc = profile.ctc ?? ctcLpa(currentSalary)
  const low = paysBelow(job, ctc)
  if (low && ctc) out.push({ label: `Pays up to ${lpa(low)}`, tone: 'amber', why: `Below your current CTC of ${lpa(ctc)}` })
  const notice = profile.notice || noticePeriod
  if (job.immediate && (noticeDays(notice) ?? 0) >= 30) out.push({ label: 'Immediate joiners', tone: 'amber', why: `Wants people who can join now; your notice period is ${notice}` })
  const other = appliedAt(job, tracked)
  if (other) out.push({ label: `Applied at ${job.company}`, tone: 'neutral', why: `You applied for ${other.job.title} here` })
  return out
}

