// Drafts answers to the questions on a company's application form, from your resume, the job and your
// saved short answers. Runs on the device. Story questions get [brackets] for the facts only you know,
// so nothing about you is made up.
import type { Answers } from './apply'
import type { Job } from './jobs'
import type { Fit } from './match'
import type { Profile } from './parse'

export interface AnswerContext { profile: Profile; job: Job; fit: Fit; answers: Answers }

/** Ready-made questions people meet on most forms. */
export const QUICK_QUESTIONS = [
  'Why do you want to work here?',
  'Tell us about yourself.',
  'Describe a time you aligned stakeholders with conflicting priorities. What was the outcome?',
  'What are your salary expectations?',
  'When are you available to start?',
  'Are you open to relocating and working from the office?',
  'What is a project you are most proud of?',
]

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
const yearsText = (y: number) => (y >= 1 ? `${Math.round(y)} year${Math.round(y) === 1 ? '' : 's'}` : 'early-career experience')

/** "In 100 words or less" → 100. */
function wordLimit(q: string) {
  const m = q.match(/(\d{2,4})\s*(?:words?|word limit)/i) || q.match(/(?:max(?:imum)?|up to|under|less than|no more than)\s*(\d{2,4})\s*words?/i)
  return m ? Number(m[1]) : 0
}

/** Keeps whole sentences under the limit. */
function fit(text: string, limit: number) {
  if (!limit || text.split(/\s+/).length <= limit) return text
  const sentences = text.match(/[^.!?]+[.!?]+(\s|$)/g) || [text]
  let out = ''
  for (const s of sentences) {
    const next = (out + s).trim()
    if (next.split(/\s+/).length > limit) break
    out = next + ' '
  }
  return (out.trim() || text.split(/\s+/).slice(0, limit).join(' ')).trim()
}

export function draftAnswer(question: string, ctx: AnswerContext): string {
  const { profile: p, job, fit: f, answers: a } = ctx
  const q = question.toLowerCase()
  const now = p.experience[0]
  const role = now?.title || p.targetRole || 'my current role'
  const at = now?.company ? ` at ${now.company}` : ''
  const matched = f.matched.slice(0, 3)
  const skills = matched.length ? matched : p.skills.slice(0, 3)
  const limit = wordLimit(question)
  const say = (t: string) => fit(t.replace(/\s+/g, ' ').trim(), limit)

  // Short facts first: these come from the answers saved on this device.
  if (/salary|compensation|ctc|pay expectation|expected pay|package/.test(q)) {
    return say(a.expectedSalary
      ? `My expected compensation is ${a.expectedSalary}${a.currentSalary ? ` (current: ${a.currentSalary})` : ''}, and I'm open to discussing the full package.`
      : `I'm looking for a package in line with the market for a ${job.title} role in ${job.location || 'this location'}, based on my ${yearsText(p.years)} of experience. I'm open to discussing it. [Add your number, like ₹26 LPA]`)
  }
  if (/notice|available to start|start date|when can you (start|join)|joining|availability/.test(q)) {
    return say(a.noticePeriod ? `I can start after my notice period of ${a.noticePeriod}.` : 'I can start within [30 days] of an offer.')
  }
  if (/relocat|work from (the )?office|in[- ]office|onsite|on-site|hybrid|commute/.test(q)) {
    return say(a.relocate || `Yes. I'm open to ${/relocat/.test(q) ? 'relocating and ' : ''}working from the office as the team needs. [Change this if it isn't true for you]`)
  }
  if (/authori[sz]|visa|sponsor|right to work|citizen/.test(q)) {
    return say(a.workAuth || 'I am authorised to work in India and do not need sponsorship. [Check this is right for you]')
  }

  // "How many years of experience do you have with Figma?"
  const skill = p.skills.find((s) => q.includes(s.toLowerCase()))
  if (skill && /years?|experience|how (long|much)|proficien|familiar|level/.test(q)) {
    return say(`I've used ${skill} throughout my ${yearsText(p.years)} as ${/^[aeiou]/i.test(role) ? 'an' : 'a'} ${role}${at}, as part of my day-to-day work. [Add one example of what you built with it]`)
  }

  if (/why (do you want|are you interested|us|this (company|role|job))|why .*(join|work (here|at|with))|interest(ed)? in (this|the|our)|what (attracts|excites|draws) you/.test(q)) {
    return say(`I'm excited about the ${job.title} role at ${job.company} because it lines up closely with what I do best. As ${/^[aeiou]/i.test(role) ? 'an' : 'a'} ${role}${at}, I've worked with ${list(skills)}, which this role asks for. ${f.missing[0] ? `I'd also grow in ${f.missing[0]}, which I'm keen to deepen. ` : ''}I'd like to bring that experience to ${job.company} and [one specific thing about the company, its product or mission that appeals to you].`)
  }
  if (/about yourself|introduce yourself|describe yourself|summary|who are you|background/.test(q)) {
    return say(`I'm ${/^[aeiou]/i.test(role) ? 'an' : 'a'} ${role}${at} with ${yearsText(p.years)} of experience. My core strengths are ${list(p.skills.slice(0, 4))}. ${p.experience[1] ? `Before that I was ${p.experience[1].title}${p.experience[1].company ? ` at ${p.experience[1].company}` : ''}. ` : ''}I'm now looking for a ${job.title} role where I can [what you want to do next].`)
  }
  if (/stakeholder|conflict|disagree|competing|priorit|align|push ?back|influence/.test(q)) {
    return say(`At ${now?.company || 'my last company'}, [stakeholders, like product and sales] wanted different things for [the project]. I brought them together, laid out the user evidence and the trade-offs, and proposed [the decision you made]. We agreed on it within [timeframe], and the result was [the outcome, like a 20% lift in completion]. It taught me to align people on the user problem first, then on the solution.`)
  }
  if (/proud|achievement|accomplish|impact|project you|best work|favou?rite project/.test(q)) {
    return say(`One project I'm proud of is [project name]${at}. The problem was [the problem]. I led [your part], using ${list(skills)}. The result was [measurable outcome], and it changed how the team [what changed afterwards].`)
  }
  if (/challenge|difficult|fail|mistake|setback|obstacle|learn(ed)? from/.test(q)) {
    return say(`On [project]${at}, [what went wrong or the challenge]. I [what you did to fix it], and we [the outcome]. Since then I [what you do differently now].`)
  }
  if (/process|approach|how do you (work|design|build|handle)|workflow|tools/.test(q)) {
    return say(`My approach starts with understanding the problem and the people it affects, then moves to quick options, testing and iterating. Day to day I work with ${list(p.skills.slice(0, 5))}. ${/\bai\b|artificial/.test(q) ? 'I use AI tools to speed up research synthesis and early exploration, and keep the final decisions and craft my own. ' : ''}[Add one short example]`)
  }
  if (/linkedin|portfolio|website|\burl\b/.test(q)) {
    return 'Use the copy buttons under "Your details" for links.'
  }

  // Anything else: a short, relevant answer to build on.
  return say(`As ${/^[aeiou]/i.test(role) ? 'an' : 'a'} ${role} with ${yearsText(p.years)} of experience in ${list(skills)}, [answer the question directly in one sentence]. For example, ${now?.company ? `at ${now.company}` : 'in my last role'} I [a concrete example and its result].`)
}
