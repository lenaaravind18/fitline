import { useEffect, useRef, useState } from 'react'
import { FRAG, UNIFORMS, VERT } from './orb-shader'

// The Kais orb from the KEBS B2B app, in React: a WebGL watercolour "Bloop" swirling inside a glass
// sphere, with a turning sheen, a fixed highlight and sparkles. `busy` switches the Bloop to its
// thinking shape (five nodes circling) and speeds the sphere up.

type Rgb = [number, number, number]
const hex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]

/** Space UI's blue palette, close to the Fitwise brand blue. */
const PALETTE = { main: hex('#DCF7FF'), low: hex('#0a66c2'), mid: hex('#7fd0ff'), high: hex('#FFFDEF') }

type State = 'listen' | 'think'

/** The WebGL Bloop. Falls back to a CSS gradient without WebGL2, and to a still frame under reduced motion. */
function Bloop({ size, state, sphere = 0.6 }: { size: number; state: State; sphere?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef(state)
  const [fallback, setFallback] = useState(false)
  useEffect(() => { stateRef.current = state }, [state])

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    let gl: WebGL2RenderingContext | null = null
    try { gl = el.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false }) } catch { gl = null }
    if (!gl || gl.isContextLost()) { setFallback(true); return }
    const g = gl
    const compile = (type: number, src: string) => {
      const s = g.createShader(type)!
      g.shaderSource(s, src)
      g.compileShader(s)
      return g.getShaderParameter(s, g.COMPILE_STATUS) ? s : null
    }
    const vs = compile(g.VERTEX_SHADER, VERT)
    const fs = compile(g.FRAGMENT_SHADER, FRAG)
    if (!vs || !fs) { setFallback(true); return }
    const prog = g.createProgram()!
    g.attachShader(prog, vs)
    g.attachShader(prog, fs)
    g.linkProgram(prog)
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) { setFallback(true); return }
    g.useProgram(prog)
    g.bindVertexArray(g.createVertexArray())
    const loc = Object.fromEntries(UNIFORMS.map((u) => [u, g.getUniformLocation(prog, u)])) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>

    const start = performance.now()
    let last = start
    let tracked = { state: stateRef.current, at: 0 }
    const avg = [0, 0, 0, 0]
    const cum = [0, 0, 0, 0]
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0
    let visible = true

    const levels = (s: State, time: number) => {
      const mic = s === 'think' ? 0.16 + (Math.sin(time * 3.6) * 0.5 + 0.5) * 0.26 : Math.sin(time * 2) * 0.1 + 0.1
      return { mic, avg: s === 'think' ? [mic, mic * 0.45, mic * 0.85, mic * 0.35] : [mic, mic * 0.6, mic * 0.4, mic] }
    }

    const draw = (still: boolean) => {
      const px = Math.max(1, Math.round(size * Math.min(devicePixelRatio || 1, 2)))
      if (el.width !== px || el.height !== px) { el.width = px; el.height = px }
      const now = performance.now()
      const time = still ? 40 : (now - start) / 1000
      const s = stateRef.current
      if (tracked.state !== s) tracked = { state: s, at: time }
      const enteredAt = still ? time - 3 : tracked.at
      const lv = levels(s, time)
      const dt = Math.min(now - last, 100) / 1000
      last = now
      for (let i = 0; i < 4; i++) {
        avg[i] += (lv.avg[i] - avg[i]) * 0.55
        cum[i] += avg[i] * (60 * dt) * 0.25
      }
      g.viewport(0, 0, px, px)
      g.uniform1f(loc.uSphere, sphere)
      g.uniform1f(loc.uTime, time)
      g.uniform1f(loc.uMic, lv.mic)
      g.uniform1f(loc.uListen, s === 'listen' ? 1 : 0)
      g.uniform1f(loc.uListenAt, s === 'listen' ? enteredAt : 0)
      g.uniform1f(loc.uThink, s === 'think' ? 1 : 0)
      g.uniform1f(loc.uThinkAt, s === 'think' ? enteredAt : 0)
      g.uniform1f(loc.uSpeak, 0)
      g.uniform1f(loc.uSpeakAt, 0)
      g.uniform1f(loc.uWcStrength, 0.5)
      g.uniform1f(loc.uWcAnimated, 0)
      g.uniform4fv(loc.uAvg, avg)
      g.uniform4fv(loc.uCum, cum)
      g.uniform2f(loc.uViewport, px, px)
      g.uniform3fv(loc.uMain, PALETTE.main)
      g.uniform3fv(loc.uLow, PALETTE.low)
      g.uniform3fv(loc.uMid, PALETTE.mid)
      g.uniform3fv(loc.uHigh, PALETTE.high)
      g.clearColor(0, 0, 0, 0)
      g.clear(g.COLOR_BUFFER_BIT)
      g.drawArrays(g.TRIANGLES, 0, 3)
    }

    // Only animate while on screen and the tab is visible.
    const kick = () => {
      cancelAnimationFrame(raf)
      if (motion.matches) return draw(true)
      if (!visible || document.hidden) return
      const loop = () => { draw(false); raf = requestAnimationFrame(loop) }
      raf = requestAnimationFrame(loop)
    }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick() })
    io.observe(el)
    document.addEventListener('visibilitychange', kick)
    motion.addEventListener('change', kick)
    kick()
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      document.removeEventListener('visibilitychange', kick)
      motion.removeEventListener('change', kick)
      // Free the program but keep the context: React may run this effect again on the same canvas.
      g.deleteProgram(prog)
      g.deleteShader(vs)
      g.deleteShader(fs)
    }
  }, [size, sphere])

  return (
    <span className="relative block" style={{ width: size, height: size }} aria-hidden="true">
      {fallback
        ? <span className="kais-fallback" />
        : <canvas ref={canvas} className="block size-full" />}
    </span>
  )
}

const SPARKLE = 'M12 0C12.9 7.2 16.8 11.1 24 12C16.8 12.9 12.9 16.8 12 24C11.1 16.8 7.2 12.9 0 12C7.2 11.1 11.1 7.2 12 0Z'
const Spark = ({ className }: { className: string }) => <svg className={`kspk ${className}`} viewBox="0 0 24 24"><path d={SPARKLE} /></svg>

/** The Kais sphere: glass ball, Bloop inside, highlight and sparkles. */
export function KaisOrb({ size = 96, busy = false, still = false, className = '' }: { size?: number; busy?: boolean; still?: boolean; className?: string }) {
  // `still` draws the CSS sphere without WebGL: for small avatars repeated down a chat, since browsers cap live WebGL contexts.
  if (still) return (
    <div className={`kais-float kais-mini ${className}`} style={{ ['--orb' as string]: `${size}px` }} aria-hidden="true">
      <div className="kais-orb"><span className="kais-fallback" /><i className="kais-shine" /></div>
    </div>
  )
  return (
    <div className={`kais-float ${busy ? 'is-busy' : ''} ${className}`} style={{ ['--orb' as string]: `${size}px` }} aria-hidden="true">
      <div className={`kais-orb ${busy ? 'is-busy' : ''}`}>
        <span className="kais-bloop"><Bloop size={Math.round(size * 1.3)} state={busy ? 'think' : 'listen'} /></span>
        <span className="kais-sheen" />
        <i className="kais-shine" />
        <Spark className="kspk-main" />
      </div>
      <Spark className="ks1" />
      <Spark className="ks2" />
      <Spark className="ks3" />
      <Spark className="ks4" />
      <Spark className="ks5" />
    </div>
  )
}
