// Scout: a chat agent for the job search, laid out like the KEBS "Ask Kais" assistant.
// Greeting with suggestions; each answer shows its thinking steps, streams in, and can carry an
// action card (jobs, a guided Naukri-style application, skill gaps, follow-ups…).
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Briefcase, Check, ChevronDown, Copy, Edit, ExternalLink, MapPin, Plus, RefreshCw, Send, Sparkles, X } from '../components/icons'
import { KaisOrb } from '../components/Orb'
import { ArrowUp20Filled, Mic20Regular, History20Regular, ThumbLike20Regular, ThumbLike20Filled, ThumbDislike20Regular, ThumbDislike20Filled, Compose20Regular, Stop20Filled, Flash20Filled, ArrowDown20Regular, ThumbDislike16Regular } from '@fluentui/react-icons'
import { ApplySheet } from '../components/ApplySheet'
import { CopyButton } from '../components/ApplyKit'
import { useDescription } from '../components/JobDetail'
import { CompanyLogo, FitRing } from '../components/ui'
import { coverLetter, detailsFrom, saveAnswer, useAnswers, type Answers } from '../lib/apply'
import { onTrack, timeAgo, type Ranked } from '../lib/match'
import { outreachFor } from '../lib/outreach'
import type { Profile } from '../lib/parse'
import { askFor, respond, saveScout, STARTERS, uid, useScout, type ApplyStage, type Card, type Chat, type Msg } from '../lib/scout'
import { useStore } from '../lib/store'

const DAY = 86400000

/** **bold**, "- " bullets and line breaks: all Scout needs, rendered as elements (no HTML strings). */
function Md({ text }: { text: string }) {
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i} className="font-semibold text-foreground">{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>))
  const blocks: ReactNode[] = []
  let list: string[] = []
  const flush = () => { if (list.length) { blocks.push(<ul key={blocks.length} className="my-1.5 space-y-1">{list.map((l, i) => <li key={i} className="flex gap-2.5"><span className="mt-[9px] size-1 shrink-0 rounded-full bg-[var(--soft)]" aria-hidden="true" /><span>{inline(l)}</span></li>)}</ul>); list = [] } }
  for (const line of text.split('\n')) {
    if (line.startsWith('- ')) { list.push(line.slice(2)); continue }
    flush()
    if (line.trim()) blocks.push(<p key={blocks.length} className="my-1">{inline(line)}</p>)
  }
  flush()
  return <>{blocks}</>
}

export function Scout() {
  const { profile, ranked, tracked, lastVisit, track } = useStore()
  const answers = useAnswers()
  const st = useScout()
  const chat = st.chats.find((c) => c.id === st.active)
  const [streaming, setStreaming] = useState<{ mi: number; phase: 'think' | 'answer'; revealed: number; n: number } | null>(null)
  const [draft, setDraft] = useState('')
  const [history, setHistory] = useState(false)
  const [params, setParams] = useSearchParams()
  const end = useRef<HTMLDivElement>(null)
  const nav = useNavigate()
  const [atEnd, setAtEnd] = useState(true)
  const timers = useRef<number[]>([])

  const byId = useMemo(() => new Map(ranked.map((r) => [r.job.id, r])), [ranked])

  const update = useCallback((c: Chat) => {
    const s = structuredClone(st)
    const i = s.chats.findIndex((x) => x.id === c.id)
    if (i >= 0) s.chats[i] = c
    else s.chats.unshift(c)
    s.active = c.id
    saveScout(s)
  }, [st])

  const stop = () => { timers.current.forEach(clearTimeout); timers.current = []; setStreaming(null) }
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  // Show the jump-to-latest button once the end of the chat scrolls out of view.
  useEffect(() => {
    const el = end.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setAtEnd(e.isIntersecting), { rootMargin: '0px 0px 40px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const scrollDown = () => requestAnimationFrame(() => end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }))

  /** Adds the user's message and plays Scout's reply: thinking steps one by one, then the text streams in. */
  const send = useCallback((text: string, base?: Chat) => {
    text = text.trim()
    if (!text || !profile || streaming) return
    const c: Chat = structuredClone(base || chat || { id: uid(), title: text.slice(0, 48), ts: Date.now(), msgs: [] })
    c.msgs.push({ role: 'user', text })
    c.ts = Date.now()
    const r = respond(text, { profile, ranked, tracked, answers, lastVisit, chat: c })
    if (r.save) for (const [k, v] of Object.entries(r.save)) saveAnswer(k as keyof Answers, v as string)
    const { patch, save: _save, ...msg } = r
    Object.assign(c, patch || {})
    const steps = msg.steps?.length ? msg.steps : ['Understanding your request']
    c.msgs.push({ role: 'ai', ...msg, steps })
    const mi = c.msgs.length - 1
    update(c)
    setDraft('')
    const t0 = Date.now()
    setStreaming({ mi, phase: 'think', revealed: 1, n: 0 })
    scrollDown()
    const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms))
    const reveal = (k: number) => {
      if (k < steps.length) { setStreaming({ mi, phase: 'think', revealed: k + 1, n: 0 }); scrollDown(); later(() => reveal(k + 1), 480); return }
      c.msgs[mi].thoughtMs = Date.now() - t0
      update(c)
      let n = 0
      const step = () => {
        n += 4 + Math.floor(Math.random() * 5)
        if (n >= msg.text.length) { setStreaming(null); scrollDown(); return }
        setStreaming({ mi, phase: 'answer', revealed: steps.length, n })
        later(step, 16)
      }
      step()
    }
    later(() => reveal(1), 480)
  }, [profile, ranked, tracked, answers, lastVisit, chat, streaming, update])

  // Arriving with ?q= (from Home's "Ask Scout" bar) starts a new chat with that question.
  useEffect(() => {
    const q = params.get('q')
    if (!q || !profile) return
    setParams({}, { replace: true })
    saveScout({ ...st, active: null })
    send(q, { id: uid(), title: q.slice(0, 48), ts: Date.now(), msgs: [] })
  }, [params]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!profile) return null
  const msgs = chat?.msgs || []

  const newChat = () => { stop(); saveScout({ ...st, active: null }); setHistory(false) }
  const regen = () => {
    if (!chat || streaming) return
    const lastUser = [...chat.msgs].reverse().find((m) => m.role === 'user')
    if (!lastUser) return
    const c = structuredClone(chat)
    while (c.msgs.length && c.msgs[c.msgs.length - 1].role === 'ai') c.msgs.pop()
    c.msgs.pop()
    send(lastUser.text, c)
  }
  const say = (text: string, follow?: string[]) => {
    if (!chat) return
    const c = structuredClone(chat)
    c.msgs.push({ role: 'ai', text, follow })
    update(c)
    setTimeout(scrollDown, 80)
  }
  const setFb = (i: number, v: 1 | -1) => { if (!chat) return; const c = structuredClone(chat); c.msgs[i].fb = c.msgs[i].fb === v ? 0 : v; update(c) }
  // "Change" on a detail: Scout asks that one question again; the answer takes you back to the review.
  const setApplyStage = (stage: ApplyStage) => {
    if (!chat?.apply || streaming) return
    const r = byId.get(chat.apply.jobId)
    if (!r) return
    const c = structuredClone(chat)
    const rep = askFor(stage, r, { ...c.apply!, stage })
    Object.assign(c, rep.patch || {})
    c.msgs.push({ role: 'ai', text: rep.text, card: rep.card, follow: rep.follow })
    update(c)
    scrollDown()
  }

  return (
    <div className="scout mx-auto flex min-h-[calc(100dvh-57px)] max-w-[860px] flex-col px-3 sm:px-5">
      {/* Header: back, Scout, history and new chat */}
      <div className="sticky top-[calc(57px+env(safe-area-inset-top))] z-20 -mx-3 flex items-center gap-1 bg-background/85 px-2 py-2 backdrop-blur-xl sm:-mx-5 sm:px-4">
        <button type="button" className="btn btn-ghost btn-sm !px-2" onClick={() => (msgs.length ? newChat() : nav('/'))} aria-label={msgs.length ? 'Back to start' : 'Back to Home'}><ArrowLeft className="size-5" /></button>
        <button type="button" onClick={() => setHistory((h) => !h)} className="flex min-w-0 items-center gap-2 rounded-full py-1 pr-2.5 pl-1 hover:bg-muted" aria-expanded={history} aria-label="Your chats with Scout">
          <KaisOrb size={26} still />
          <span className="text-[16px] font-bold tracking-tight">Scout</span>
          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">AI job agent</span>
        </button>
        <span className="flex-1" />
        <button type="button" className="btn btn-ghost btn-sm !px-2" onClick={() => setHistory((h) => !h)} aria-label="History"><History20Regular className="size-5" /></button>
        <button type="button" className="btn btn-ghost btn-sm !px-2" onClick={newChat} aria-label="New chat"><Compose20Regular className="size-5" /></button>
        {history && <HistoryMenu onPick={(id) => { stop(); saveScout({ ...st, active: id }); setHistory(false) }} onClose={() => setHistory(false)} onNew={newChat} />}
      </div>

      <div className="flex-1 pb-4" aria-live="polite">
        {msgs.length === 0 ? (
          <Hello profile={profile} ranked={ranked} onAsk={send} />
        ) : (
          <div className="space-y-6 pt-3">
            {msgs.map((m, i) => {
              const live = streaming?.mi === i ? streaming : null
              const last = i === msgs.length - 1
              if (m.role === 'user') return (
                <div key={i} className="flex justify-end fade-in">
                  <div className="max-w-[84%] rounded-[16px_16px_6px_16px] bg-primary px-4 py-2.5 text-[14.5px] leading-[1.45] whitespace-pre-wrap text-white shadow-[0_6px_16px_color-mix(in_srgb,var(--primary)_25%,transparent)]">{m.text}</div>
                </div>
              )
              return (
                <div key={i} className="flex gap-2.5 fade-in">
                  <span className="mt-0.5 shrink-0">{live ? <KaisOrb size={28} busy /> : <KaisOrb size={28} still />}</span>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Thinking m={m} live={live} onToggle={() => { const c = structuredClone(chat!); (c.msgs[i] as Msg & { open?: boolean }).open = !(c.msgs[i] as Msg & { open?: boolean }).open; update(c) }} />
                  {(!live || live.phase === 'answer') && (
                    <div className="text-[14.5px] leading-[1.6] text-soft">
                      <Md text={live ? m.text.slice(0, live.n) : m.text} />
                      {live && <span className="scout-caret" aria-hidden="true" />}
                    </div>
                  )}
                  {!live && m.card && (
                    <ScoutCard card={m.card} byId={byId} profile={profile} tracked={tracked} track={track} chat={chat!} isLast={last} onAsk={send} onStage={setApplyStage} onSay={say} />
                  )}
                  {!live && (
                    <div className="-ml-1.5 flex gap-0.5 text-muted-foreground">
                      <CopyIcon text={m.text} />
                      {last && <button type="button" className="scout-tool" onClick={regen} aria-label="Regenerate" title="Regenerate"><RefreshCw className="size-4" /></button>}
                      <button type="button" className={`scout-tool ${m.fb === 1 ? 'on' : ''}`} onClick={() => setFb(i, 1)} aria-label="Good response" aria-pressed={m.fb === 1}>{m.fb === 1 ? <ThumbLike20Filled className="size-4" /> : <ThumbLike20Regular className="size-4" />}</button>
                      <button type="button" className={`scout-tool ${m.fb === -1 ? 'on' : ''}`} onClick={() => setFb(i, -1)} aria-label="Bad response" aria-pressed={m.fb === -1}>{m.fb === -1 ? <ThumbDislike20Filled className="size-4" /> : <ThumbDislike20Regular className="size-4" />}</button>
                    </div>
                  )}
                  {!live && last && m.follow && m.follow.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.follow.map((f) => (
                        <button key={f} type="button" onClick={() => send(f)} className="scout-follow">
                          <ArrowRight className="size-3.5 text-primary" />{f}
                        </button>
                      ))}
                    </div>
                  )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
        <div ref={end} />
      </div>

      {!atEnd && msgs.length > 0 && (
        <button type="button" onClick={scrollDown} className="scout-jump" aria-label="Jump to the latest message"><ArrowDown20Regular className="size-5" /></button>
      )}

      <Composer value={draft} onChange={setDraft} onSend={() => send(draft)} busy={!!streaming} onStop={stop} placeholder={chat?.apply && chat.apply.stage !== 'review' ? 'Type your answer…' : 'Type message here…'} onQuick={(q) => send(q)} />
    </div>
  )
}

function CopyIcon({ text }: { text: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button type="button" className="scout-tool" aria-label="Copy" title="Copy" onClick={async () => { try { await navigator.clipboard.writeText(text.replace(/\*\*/g, '')); setOk(true); setTimeout(() => setOk(false), 1400) } catch { /* blocked */ } }}>
      {ok ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
    </button>
  )
}

function Thinking({ m, live, onToggle }: { m: Msg & { open?: boolean }; live: { phase: string; revealed: number } | null; onToggle: () => void }) {
  if (!m.steps?.length) return null
  const thinking = live?.phase === 'think'
  const shown = thinking ? m.steps.slice(0, live!.revealed) : m.steps
  const open = thinking || m.open
  return (
    <div className="text-[13px]">
      {thinking ? (
        <div className="flex items-center gap-2 text-muted-foreground"><span className="scout-dot" /><span className="scout-shimmer">Thinking…</span></div>
      ) : (
        <button type="button" onClick={onToggle} aria-expanded={!!open} className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
          <Sparkles className="size-4 text-primary" />
          Thought for {((m.thoughtMs || 1500) / 1000).toFixed(1)}s · {m.steps.length} {m.steps.length === 1 ? 'step' : 'steps'}
          <ChevronDown className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      )}
      {open && (
        <ol className="mt-2 ml-1 space-y-1.5 border-l border-border pl-3.5">
          {shown.map((s, j) => {
            const cur = thinking && j === shown.length - 1
            return (
              <li key={j} className={`flex items-center gap-2 ${cur ? 'text-foreground' : 'text-muted-foreground'}`}>
                {cur ? <span className="size-3 animate-spin rounded-full border-[1.5px] border-[var(--faint)] border-t-primary" /> : <Check className="size-3.5 text-success" />}
                <span className={cur ? 'scout-shimmer' : ''}>{s}</span>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

function Hello({ profile, ranked, onAsk }: { profile: Profile; ranked: Ranked[]; onAsk: (q: string) => void }) {
  const { loading } = useStore()
  const name = profile.name && profile.name !== 'You' ? profile.name.split(' ')[0] : 'there'
  const mine = ranked.filter((r) => onTrack(r.fit))
  const strong = mine.filter((r) => r.fit.overall >= profile.minFit).length
  const fresh = mine.filter((r) => Date.now() - +new Date(r.job.firstSeen) < DAY).length
  return (
    <div className="flex min-h-[52vh] flex-col justify-center py-6">
      <KaisOrb size={64} className="mb-5 self-start" />
      <h1 className="scout-hello text-[30px] leading-[1.1] font-bold tracking-[-0.04em] sm:text-[36px]">Hi, {name}.<br />How can I help you?</h1>
      <p className="mt-3 max-w-[560px] text-[14px] text-muted-foreground">
        {loading && !ranked.length ? <>I'm Scout, your job agent. I'm checking company careers pages for roles like {profile.targetRole || 'yours'} right now. Ask me anything while I look.</> : <>I'm Scout, your job agent. I'm watching <b className="text-foreground">{mine.length}</b> roles like {profile.targetRole || 'yours'}: <b className="text-foreground">{strong}</b> strong matches{fresh ? <>, <b className="text-foreground">{fresh}</b> new today</> : ''}. I can find roles, apply with you step by step, and keep your search moving.</>}
      </p>
      <p className="mt-7 mb-1 text-[12px] font-semibold text-muted-foreground">Suggested</p>
      <div className="flex flex-col items-start">
        {STARTERS.map((q) => (
          <button key={q} type="button" onClick={() => onAsk(q)} className="group flex items-center gap-2.5 rounded-lg py-2 pr-3 text-left text-[14.5px] font-medium text-soft hover:text-foreground">
            <svg viewBox="0 0 24 24" className="size-4 text-muted-foreground group-hover:text-primary" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 18v-2a6 6 0 0 1 6-6h10" /><path d="m15 5 5 5-5 5" /></svg>
            {q}
          </button>
        ))}
      </div>
    </div>
  )
}

function Composer({ value, onChange, onSend, busy, onStop, placeholder, onQuick }: { value: string; onChange: (v: string) => void; onSend: () => void; busy: boolean; onStop: () => void; placeholder: string; onQuick: (q: string) => void }) {
  const ta = useRef<HTMLTextAreaElement>(null)
  const [listening, setListening] = useState(false)
  const [quick, setQuick] = useState(false)
  useEffect(() => { const el = ta.current; if (!el) return; el.style.height = 'auto'; el.style.height = `${Math.min(140, el.scrollHeight)}px` }, [value])
  // Voice input with the browser's own speech recognition, where it exists (Chrome, Edge, Android).
  type SR = { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; start: () => void }
  const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }
  const Rec = W.SpeechRecognition || W.webkitSpeechRecognition
  const listen = () => {
    if (!Rec || listening) return
    const r = new Rec()
    r.lang = 'en-IN'
    r.interimResults = true
    r.onresult = (e) => onChange(Array.from(e.results).map((x) => x[0].transcript).join(''))
    r.onend = () => setListening(false)
    setListening(true)
    r.start()
  }
  return (
    <form className="sticky bottom-[var(--tabbar)] z-20 -mx-3 bg-gradient-to-t from-background from-70% to-transparent px-3 pt-3 pb-3 sm:-mx-5 sm:px-5 md:bottom-0" onSubmit={(e) => { e.preventDefault(); onSend() }}>
      {quick && (
        <div className="scout-quick fade-in" role="menu" aria-label="Quick actions">
          {STARTERS.map((q) => (
            <button key={q} type="button" role="menuitem" onClick={() => { setQuick(false); onQuick(q) }}><Flash20Filled className="size-4 shrink-0 text-[#f59e0b]" />{q}</button>
          ))}
        </div>
      )}
      <div className="scout-box">
        <button type="button" className={`scout-bolt ${quick ? 'on' : ''}`} onClick={() => setQuick((q) => !q)} aria-label="Quick actions" aria-expanded={quick} disabled={busy}><Flash20Filled className="size-5" /></button>
        <textarea
          ref={ta}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSend() } }}
          onFocus={() => setQuick(false)}
          placeholder={listening ? 'Listening…' : placeholder}
          aria-label="Message Scout"
          enterKeyHint="send"
          className="max-h-[140px] min-w-0 flex-1 resize-none bg-transparent py-2 text-[15px] leading-[1.45] font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground"
        />
        {Rec && <button type="button" className={`scout-mic ${listening ? 'on' : ''}`} onClick={listen} aria-label="Speak your message"><Mic20Regular className="size-5" /></button>}
        {busy ? (
          <button type="button" className="scout-send stop" onClick={onStop} aria-label="Stop"><Stop20Filled className="size-4" /></button>
        ) : (
          <button type="submit" className="scout-send" disabled={!value.trim()} aria-label="Send"><Send className="size-[18px]" /></button>
        )}
      </div>
      <p className="mt-1.5 hidden text-center text-[11px] text-faint sm:block">Scout prepares everything. You decide what gets sent.</p>
    </form>
  )
}

function HistoryMenu({ onPick, onClose, onNew }: { onPick: (id: string) => void; onClose: () => void; onNew: () => void }) {
  const st = useScout()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose() }
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    setTimeout(() => document.addEventListener('mousedown', h))
    document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k) }
  }, [onClose])
  const remove = (id: string) => saveScout({ chats: st.chats.filter((c) => c.id !== id), active: st.active === id ? null : st.active })
  return (
    <div ref={ref} className="absolute top-full left-3 z-30 mt-1 w-[min(340px,calc(100vw-24px))] rounded-xl bg-popover p-1.5 shadow-overlay sm:left-5" role="dialog" aria-label="Your chats">
      <button type="button" onClick={onNew} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13.5px] font-semibold hover:bg-muted"><Plus className="size-4" />New chat</button>
      <div className="my-1 h-px bg-border" />
      {st.chats.length === 0 && <p className="px-2.5 py-3 text-[13px] text-muted-foreground">No chats yet.</p>}
      <div className="max-h-[50vh] overflow-y-auto">
        {st.chats.map((c) => (
          <div key={c.id} className={`group flex items-center gap-1 rounded-lg ${c.id === st.active ? 'bg-muted' : 'hover:bg-muted'}`}>
            <button type="button" onClick={() => onPick(c.id)} className="min-w-0 flex-1 px-2.5 py-2 text-left">
              <p className="truncate text-[13.5px] font-medium">{c.title}</p>
              <p className="text-[11.5px] text-muted-foreground">{timeAgo(new Date(c.ts).toISOString())}</p>
            </button>
            <button type="button" onClick={() => remove(c.id)} className="mr-1 grid size-7 place-items-center rounded-md text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-muted-hover focus:opacity-100" aria-label={`Delete "${c.title}"`}><X className="size-3.5" /></button>
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------- Action cards ----------
interface CardProps {
  card: Card; byId: Map<string, Ranked>; profile: Profile; tracked: ReturnType<typeof useStore>['tracked']; track: ReturnType<typeof useStore>['track']
  chat: Chat; isLast: boolean; onAsk: (q: string) => void; onStage: (s: ApplyStage) => void; onSay: (text: string, follow?: string[]) => void
}

function Gone() {
  return <div className="scout-card text-[13.5px] text-muted-foreground">This role is no longer listed.</div>
}

function ScoutCard(p: CardProps) {
  const { card, byId } = p
  if (card.type === 'jobs') return <JobsCard {...p} card={card} />
  if (card.type === 'gaps') return <GapsCard items={card.items} of={card.of} profile={p.profile} />
  if (card.type === 'market') return <MarketCard companies={card.companies} cities={card.cities} onAsk={p.onAsk} />
  if (card.type === 'followups') return <FollowupsCard ids={card.ids} {...p} />
  const r = byId.get(card.jobId)
  if (!r) return <Gone />
  if (card.type === 'apply') return <ApplyCard r={r} {...p} />
  if (card.type === 'prep') return <div className="scout-card"><JobLine r={r} /><ol className="mt-3 space-y-2.5">{card.questions.map((q, i) => <li key={i} className="flex gap-3 text-[13.5px] text-soft"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-bold text-primary">{i + 1}</span>{q}</li>)}</ol><div className="mt-3"><CopyButton text={card.questions.map((q, i) => `${i + 1}. ${q}`).join('\n')} label="Copy questions" /></div></div>
  if (card.type === 'letter') return <LetterCard r={r} profile={p.profile} />
  if (card.type === 'contacts') return <ContactsCard r={r} profile={p.profile} />
  return null
}

function JobLine({ r, right }: { r: Ranked; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <CompanyLogo name={r.job.company} domain={r.job.domain} size={40} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold">{r.job.title}</p>
        <p className="truncate text-[12.5px] text-muted-foreground">{r.job.company} · {r.job.location}</p>
      </div>
      {right ?? <FitRing value={r.fit.overall} size={40} stroke={4} />}
    </div>
  )
}

const LEVEL: Record<string, string> = { Intern: 'Internship', Junior: 'Entry level', Mid: 'Mid level', Senior: 'Senior level', Lead: 'Lead level', Manager: 'Manager level', Director: 'Director level', Executive: 'Executive' }

function expText(min?: number, max?: number) {
  if (min == null && max == null) return ''
  if (min === 0 && !max) return 'Freshers welcome'
  if (min != null && max != null && max !== min) return `${min}–${max} years`
  return `${min ?? max}+ years`
}

/** The one line in gradient: why this role is worth a look. */
function highlight(r: Ranked) {
  const m = r.fit.matched
  if (m.length) return `${r.fit.overall}% fit · you match ${m.slice(0, 2).join(', ')}${m.length > 2 ? ` and ${m.length - 2} more` : ''}`
  return `${r.fit.overall}% fit for your profile`
}

/** Jobs as tall cards you can tick, with "Apply to all" and "I don't like these" under them: an agent's shortlist. */
function JobsCard({ card, byId, onAsk, onSay, tracked, track, isLast }: CardProps & { card: Extract<Card, { type: 'jobs' }> }) {
  const nav = useNavigate()
  const { hide, lastVisit } = useStore()
  const [picked, setPicked] = useState<string[]>([])
  const list = card.ids.map((id) => byId.get(id)).filter(Boolean) as Ranked[]
  if (!list.length) return <div className="scout-card text-[13.5px] text-muted-foreground">These roles are hidden or no longer listed.</div>
  const open = list.filter((r) => !(tracked[r.job.id] && tracked[r.job.id].stage !== 'Saved'))
  const chosen = picked.length ? list.filter((r) => picked.includes(r.job.id)) : list
  const todo = chosen.filter((r) => open.includes(r))
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  // Saves every chosen role to My jobs, then starts the guided application with the first one.
  const applyAll = () => {
    if (!todo.length) return
    for (const r of todo) if (!tracked[r.job.id]) track(r.job, 'Saved', r.fit.overall)
    const first = todo[0]
    onAsk(`Apply to #${card.ids.indexOf(first.job.id) + 1}, ${first.job.title} at ${first.job.company}`)
    setPicked([])
  }
  const dislike = () => {
    for (const r of chosen) hide(r.job.id)
    setPicked([])
    const n = chosen.length
    onSay(`Got it. I've hidden ${n === 1 ? 'that role' : `those ${n} roles`} and won't show ${n === 1 ? 'it' : 'them'} again. Tell me what to look for instead, or try one of these:`, ['Show remote roles', "What's new for me today?", "Who's hiring people like me?"])
  }

  return (
    <div className="space-y-2.5">
      {list.map((r) => {
        const t = tracked[r.job.id]
        const on = picked.includes(r.job.id)
        const exp = expText(r.job.expMin, r.job.expMax)
        const fresh = !!lastVisit && +new Date(r.job.firstSeen) > +new Date(lastVisit)
        return (
          <div key={r.job.id} className={`neo-job ${on ? 'on' : ''}`}>
            <button type="button" className="absolute inset-0 rounded-[inherit]" onClick={() => nav(`/jobs/${encodeURIComponent(r.job.id)}`)} aria-label={`Open ${r.job.title} at ${r.job.company}`} />
            <div className="pointer-events-none relative flex items-start gap-3 pr-8">
              <span className="neo-logo"><CompanyLogo name={r.job.company} domain={r.job.domain} size={44} /></span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-[15.5px] leading-snug font-bold tracking-[-0.01em]">{r.job.title}</p>
                <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{r.job.company}<span className="text-faint"> · #{card.ids.indexOf(r.job.id) + 1}</span></p>
              </div>
            </div>
            <label className="neo-check">
              <input type="checkbox" checked={on} onChange={() => toggle(r.job.id)} aria-label={`Select ${r.job.title} at ${r.job.company}`} />
              <span aria-hidden="true"><Check className="size-3.5" /></span>
            </label>
            <div className="pointer-events-none relative mt-3 space-y-1.5 text-[13.5px] text-soft">
              <p className="flex items-center gap-2"><MapPin className="size-4 shrink-0 text-muted-foreground" /><span className="truncate">{r.job.location}{r.job.remote && !/remote/i.test(r.job.location) ? ' · Remote' : ''}</span></p>
              {exp && <p className="flex items-center gap-2"><Briefcase className="size-4 shrink-0 text-muted-foreground" />{exp}</p>}
            </div>
            <div className="pointer-events-none relative mt-3 flex flex-wrap gap-1.5">
              {LEVEL[r.job.seniority] && <span className="neo-chip">{LEVEL[r.job.seniority]}</span>}
              {r.job.remote && <span className="neo-chip">Remote</span>}
              {fresh && <span className="neo-chip new">New</span>}
              {t && <span className="neo-chip ok"><Check className="size-3" />{t.stage}</span>}
              <span className="neo-chip">{timeAgo(r.job.postedAt || r.job.firstSeen)}</span>
            </div>
            <p className="neo-hl pointer-events-none relative mt-3"><Sparkles className="size-4 shrink-0" /><span>{highlight(r)}</span></p>
          </div>
        )
      })}
      {card.total > list.length && (
        <Link to={card.q ? `/jobs?q=${encodeURIComponent(card.q)}` : '/jobs'} className="flex items-center justify-center gap-1.5 rounded-xl py-2 text-[13px] font-semibold text-primary hover:bg-muted/60">
          See all {card.total} in Jobs <ArrowRight className="size-4" />
        </Link>
      )}
      {isLast && (
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" className="neo-act primary" onClick={applyAll} disabled={!todo.length}>
            {picked.length ? `Apply to ${picked.length} selected` : 'Apply to all'}<ArrowUp20Filled className="size-4 rotate-45" />
          </button>
          <button type="button" className="neo-act" onClick={dislike}><ThumbDislike16Regular className="size-4" />{picked.length ? 'Not these' : "I don't like these"}</button>
        </div>
      )}
    </div>
  )
}

const ROWS: [keyof Answers, string, ApplyStage][] = [['noticePeriod', 'Notice period', 'notice'], ['currentSalary', 'Current CTC', 'current'], ['expectedSalary', 'Expected CTC', 'expected'], ['relocate', 'Open to location', 'relocate']]

/** Naukri-style apply in chat: progress, the questions answered so far, then a review with one Apply button. */
function ApplyCard({ r, profile, chat, isLast, tracked, track, onStage }: CardProps & { r: Ranked }) {
  const answers = useAnswers()
  const [open, setOpen] = useState(false)
  const [letter, setLetter] = useState(false)
  const flow = chat.apply?.jobId === r.job.id ? chat.apply : undefined
  const stage = flow?.stage
  const t = tracked[r.job.id]
  const applied = t && t.stage !== 'Saved'
  const d = detailsFrom(profile)
  const done = ROWS.filter(([k]) => answers[k]).length
  const reviewing = stage === 'review' && isLast
  const followOn = t ? new Date(+new Date(t.updatedAt) + 7 * DAY).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''

  return (
    <div className="scout-card">
      {open && <ApplySheetFor r={r} onClose={() => setOpen(false)} />}
      <JobLine r={r} />
      {/* progress: resume + four questions */}
      <div className="mt-3 flex items-center gap-1.5" aria-label={`${done + 1} of 5 details ready`}>
        {['Resume', ...ROWS.map((x) => x[1])].map((l, i) => (
          <span key={l} className={`h-1.5 flex-1 rounded-full ${i === 0 || answers[ROWS[i - 1][0]] ? 'bg-primary' : 'bg-muted'}`} title={l} />
        ))}
      </div>

      {(reviewing || applied) && (
        <>
          <dl className="mt-3 divide-y divide-border rounded-xl border border-border text-[13px]">
            <Row label="Resume" value={profile.fileName || 'Your resume'} />
            <Row label="Name" value={d.fullName} />
            {d.email && <Row label="Email" value={d.email} />}
            {d.phone && <Row label="Phone" value={d.phone} />}
            <Row label="Experience" value={`${d.years ? `${d.years} years` : '—'}${d.currentCompany ? ` · ${d.currentCompany}` : ''}`} />
            {ROWS.map(([k, label, s]) => <Row key={k} label={label} value={answers[k] || '—'} onEdit={applied ? undefined : () => onStage(s)} />)}
          </dl>
          <button type="button" onClick={() => setLetter((l) => !l)} className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-primary" aria-expanded={letter}>
            <ChevronDown className={`size-4 transition-transform ${letter ? 'rotate-180' : ''}`} />{letter ? 'Hide' : 'Show'} the cover letter
          </button>
          {letter && <LetterBody r={r} profile={profile} />}
        </>
      )}

      {applied ? (
        <p className="mt-3 flex items-center gap-2 rounded-lg bg-[var(--tag-green-bg)] px-3 py-2 text-[13px] font-medium text-[var(--tag-green-text)]">
          <Check className="size-4" />Applied {timeAgo(t.updatedAt)}. I'll remind you to follow up on {followOn}.
        </p>
      ) : reviewing ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary flex-1" onClick={() => setOpen(true)}>Apply now <ArrowRight className="size-4" /></button>
          <button type="button" className="btn btn-outline" onClick={() => track(r.job, 'Applied', r.fit.overall)}>I've already applied</button>
          <p className="w-full text-[12px] text-muted-foreground">Apply now opens {r.job.company}'s form with every answer ready to paste. You press submit there.</p>
        </div>
      ) : null}
    </div>
  )
}

function Row({ label, value, onEdit }: { label: string; value: string; onEdit?: () => void }) {
  return (
    <div className="flex items-center gap-3 px-3 py-2">
      <dt className="w-[112px] shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 truncate font-medium">{value}</dd>
      {onEdit && <button type="button" onClick={onEdit} className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Change ${label}`}><Edit className="size-3.5" /></button>}
    </div>
  )
}

function ApplySheetFor({ r, onClose }: { r: Ranked; onClose: () => void }) {
  const { html } = useDescription(r.job)
  return <ApplySheet job={r.job} fit={r.fit} html={html} onClose={onClose} />
}

function LetterBody({ r, profile }: { r: Ranked; profile: Profile }) {
  const text = coverLetter(profile, r.job, r.fit)
  return (
    <div className="mt-2 rounded-xl bg-background/60 p-3">
      <p className="text-[13px] leading-[1.6] whitespace-pre-wrap text-soft">{text}</p>
      <div className="mt-2"><CopyButton text={text} label="Copy letter" /></div>
    </div>
  )
}

function LetterCard({ r, profile }: { r: Ranked; profile: Profile }) {
  return <div className="scout-card"><JobLine r={r} /><LetterBody r={r} profile={profile} /></div>
}

function ContactsCard({ r, profile }: { r: Ranked; profile: Profile }) {
  const list = outreachFor(profile, r.job, r.fit)
  return (
    <div className="scout-card !p-1.5">
      {list.map((c) => (
        <div key={c.kind} className="rounded-xl p-2.5">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold">{c.title}</p>
              <p className="text-[12.5px] text-muted-foreground">{c.why}</p>
            </div>
            <a href={c.linkedin} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm shrink-0">Find on LinkedIn <ExternalLink className="size-3.5" /></a>
          </div>
          <p className="mt-2 rounded-lg bg-background/60 p-2.5 text-[13px] text-soft">{c.note}</p>
          <div className="mt-2 flex gap-2"><CopyButton text={c.note} label="Copy note" />{c.referral && <CopyButton text={c.referral} label="Copy referral ask" />}</div>
        </div>
      ))}
    </div>
  )
}

function GapsCard({ items, of, profile }: { items: [string, number][]; of: number; profile: Profile }) {
  const { setProfile } = useStore()
  const add = (s: string) => setProfile({ ...profile, skills: [...profile.skills, s], updatedAt: new Date().toISOString() })
  const max = items[0]?.[1] || 1
  return (
    <div className="scout-card space-y-3">
      {items.map(([s, n]) => {
        const have = profile.skills.includes(s)
        return (
          <div key={s} className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2 text-[13.5px]"><span className="font-semibold">{s}</span><span className="text-[12px] text-muted-foreground">{n} of {of} roles</span></div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(n / max) * 100}%` }} /></div>
            </div>
            <button type="button" disabled={have} onClick={() => add(s)} className={`btn btn-sm shrink-0 ${have ? 'btn-ghost text-success' : 'btn-outline'}`}>{have ? <><Check className="size-3.5" />Added</> : <><Plus className="size-3.5" />Add</>}</button>
          </div>
        )
      })}
    </div>
  )
}

function MarketCard({ companies, cities, onAsk }: { companies: [string, number][]; cities: [string, number][]; onAsk: (q: string) => void }) {
  const col = (title: string, rows: [string, number][], q: (n: string) => string) => {
    const max = rows[0]?.[1] || 1
    return (
      <div className="min-w-0 flex-1">
        <p className="mb-2 text-[12px] font-semibold text-muted-foreground">{title}</p>
        <div className="space-y-2">
          {rows.map(([n, c]) => (
            <button key={n} type="button" onClick={() => onAsk(q(n))} className="block w-full text-left">
              <div className="flex justify-between gap-2 text-[13px]"><span className="truncate font-medium hover:text-primary">{n}</span><span className="font-mono text-muted-foreground">{c}</span></div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary/80" style={{ width: `${(c / max) * 100}%` }} /></div>
            </button>
          ))}
        </div>
      </div>
    )
  }
  return <div className="scout-card flex flex-col gap-5 sm:flex-row">{col('Companies', companies, (n) => `Show roles at ${n}`)}{col('Cities', cities, (n) => (n === 'Remote' ? 'Remote roles in my field' : `Roles in ${n}`))}</div>
}

function FollowupsCard({ ids, tracked, profile }: CardProps & { ids: string[] }) {
  const me = profile.name && profile.name !== 'You' ? profile.name : '[Your name]'
  return (
    <div className="scout-card !p-1.5">
      {ids.map((id) => {
        const t = tracked[id]
        if (!t) return null
        const days = Math.floor((Date.now() - +new Date(t.updatedAt)) / DAY)
        const text = t.stage === 'Interview'
          ? `Hi [Name],\n\nThank you for taking the time to talk about the ${t.job.title} role. I enjoyed hearing about the team's work and I'm even more excited about joining ${t.job.company}.\n\nBest,\n${me}`
          : `Hi [Name],\n\nI applied for the ${t.job.title} role at ${t.job.company} ${days < 14 ? 'about a week' : `${Math.round(days / 7)} weeks`} ago and wanted to check in. I'm still very interested and happy to share work samples or references.\n\nThanks,\n${me}`
        return (
          <div key={id} className="rounded-xl p-2.5">
            <div className="flex items-center gap-3">
              <CompanyLogo name={t.job.company} domain={t.job.domain} size={36} />
              <div className="min-w-0 flex-1"><p className="truncate text-[14px] font-semibold">{t.job.title}</p><p className="text-[12.5px] text-muted-foreground">{t.job.company} · {t.stage} {days} days ago</p></div>
              <CopyButton text={text} label={t.stage === 'Interview' ? 'Copy thank-you' : 'Copy follow-up'} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
