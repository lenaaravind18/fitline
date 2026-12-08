import { useState } from 'react'
import type { Job } from '../lib/jobs'
import { Check, Copy } from './icons'

/** Description as readable text: paragraphs and headings on their own lines, list items as bullets. */
function toPlainText(html: string) {
  const root = new DOMParser().parseFromString(html, 'text/html').body
  const out: string[] = []
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) { out.push((n.textContent || '').replace(/\s+/g, ' ')); return }
    if (!(n instanceof HTMLElement)) return
    const tag = n.tagName
    if (tag === 'BR') { out.push('\n'); return }
    const block = /^(P|DIV|H[1-6]|UL|OL)$/.test(tag)
    if (block) out.push('\n\n')
    if (tag === 'LI') out.push('\n• ')
    n.childNodes.forEach(walk)
    if (block) out.push('\n\n')
  }
  root.childNodes.forEach(walk)
  return out.join('').replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** Copies the job post: title, company, location and link on top, then the description. */
export function CopyDescription({ job, html, label = 'Copy' }: { job: Job; html: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  const copy = async () => {
    const head = `${job.title}
${job.company} · ${job.location}
${job.url}`
    const text = `${head}

${toPlainText(html)}`
    const rich = `<h2>${escapeHtml(job.title)}</h2><p>${escapeHtml(job.company)} · ${escapeHtml(job.location)}<br><a href="${escapeHtml(job.url)}">${escapeHtml(job.url)}</a></p>${html}`
    try {
      // Rich copy keeps headings and bullets when pasted into Docs, Word or Notion; plain text everywhere else.
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([rich], { type: 'text/html' }) })])
      } catch {
        await navigator.clipboard.writeText(text)
      }
      setState('done')
    } catch {
      try {
        const t = document.createElement('textarea')
        t.value = text
        t.style.position = 'fixed'
        t.style.opacity = '0'
        document.body.appendChild(t)
        t.select()
        const ok = document.execCommand('copy')
        t.remove()
        setState(ok ? 'done' : 'failed')
      } catch { setState('failed') }
    }
    setTimeout(() => setState('idle'), 1800)
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label="Copy job description"
      title="Copy job description"
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] leading-none font-medium transition-[background-color,color,box-shadow] duration-150 ease-power3-out ${state === 'done' ? 'bg-[var(--tag-green-bg)] text-[var(--tag-green-text)]' : 'bg-secondary text-secondary-foreground shadow-raised hover:bg-muted'}`}
    >
      {state === 'done' ? <Check className="size-4" /> : <Copy className="size-4" />}
      <span aria-live="polite">{state === 'done' ? 'Copied' : state === 'failed' ? 'Copy failed' : label}</span>
    </button>
  )
}

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
