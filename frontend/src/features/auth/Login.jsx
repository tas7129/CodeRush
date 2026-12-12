import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Field, cx, inputCls } from '../../components/ui'
import { homeFor, useAuth } from './auth'

/* Seven semester crystals rising along a light stream: the same journey the student timeline shows. */
const SEMS = [
  { x: 60, y: 250 }, { x: 160, y: 222 }, { x: 260, y: 196 }, { x: 360, y: 164 },
  { x: 460, y: 138 }, { x: 560, y: 104 }, { x: 660, y: 74 },
]
const COLORS = ['#56D9F5', '#5CC6F7', '#648BFF', '#8B8BFC', '#A78BFA', '#D08BE0', '#FF9EC4']
const PATH = 'M10 268 C 120 250, 200 214, 300 186 S 480 140, 560 108 S 700 54, 760 40'

function CrystalPath() {
  return (
    <svg viewBox="0 0 770 300" className="w-full" role="img" aria-label="Semester 1 to Semester 7 shown as glowing crystals along a rising path">
      <defs>
        <linearGradient id="stream" x1="0" x2="1">
          <stop offset="0" stopColor="#56D9F5" stopOpacity="0.15" />
          <stop offset="0.5" stopColor="#A78BFA" stopOpacity="0.8" />
          <stop offset="1" stopColor="#FF9EC4" stopOpacity="0.4" />
        </linearGradient>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
        {COLORS.map((c, i) => (
          <linearGradient key={i} id={`facet${i}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
            <stop offset="0.45" stopColor={c} stopOpacity="0.55" />
            <stop offset="1" stopColor={c} stopOpacity="0.12" />
          </linearGradient>
        ))}
      </defs>
      <path d={PATH} fill="none" stroke="url(#stream)" strokeWidth="10" opacity="0.35" filter="url(#glow)" />
      <path d={PATH} fill="none" stroke="url(#stream)" strokeWidth="1.5" />
      <path d={PATH} fill="none" stroke="#56D9F5" strokeWidth="1" strokeDasharray="2 14" opacity="0.7" className="login-dash" />
      {SEMS.map((p, i) => {
        const s = 20 + i * 2.2
        return (
          <g key={i} transform={`translate(${p.x} ${p.y})`} className="login-crystal" style={{ animationDelay: `${i * 0.35}s` }}>
            <ellipse cx="0" cy={s + 10} rx={s * 0.9} ry="4" fill={COLORS[i]} opacity="0.25" filter="url(#glow)" />
            <circle r={s * 1.1} fill={COLORS[i]} opacity="0.18" filter="url(#glow)" />
            {/* a cut gem: four facets around a vertical axis */}
            <polygon points={`0,${-s} ${s * 0.8},0 0,${s}`} fill={`url(#facet${i})`} stroke={COLORS[i]} strokeOpacity="0.9" strokeWidth="1" />
            <polygon points={`0,${-s} ${-s * 0.8},0 0,${s}`} fill={`url(#facet${i})`} stroke={COLORS[i]} strokeOpacity="0.9" strokeWidth="1" opacity="0.75" />
            <line x1={-s * 0.8} y1="0" x2={s * 0.8} y2="0" stroke="#ffffff" strokeOpacity="0.35" />
            <line x1="0" y1={-s} x2="0" y2={s} stroke="#ffffff" strokeOpacity="0.25" />
            <text y={s + 28} textAnchor="middle" className="fill-[#9FB0C6] font-mono text-[11px]">SEM {i + 1}</text>
          </g>
        )
      })}
    </svg>
  )
}

const PORTALS = [
  ['Students', 'A semester-by-semester roadmap for the roles you want, and what to learn next.', '#56D9F5'],
  ['Faculty mentors', 'Review proof and verify skills for your mentees.', '#A78BFA'],
  ['Placement Cell', 'Batch and branch readiness, results and skill gaps.', '#FF9EC4'],
]

export default function Login() {
  const { me, login } = useAuth()
  const nav = useNavigate()
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [show, setShow] = useState(false)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  if (me) return <Navigate to={homeFor(me.role)} replace />
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null)
    try { const d = await login(u, p); nav(homeFor(d.role)) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <main className="space-bg relative min-h-screen overflow-hidden">
      <div className="starfield pointer-events-none fixed inset-0 opacity-70" aria-hidden="true" />
      {/* nebula glows */}
      <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-10 h-[520px] w-[520px] rounded-full bg-[#56D9F5]/10 blur-[120px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 bottom-0 h-[560px] w-[560px] rounded-full bg-[#A78BFA]/12 blur-[130px]" />
      <div aria-hidden="true" className="pointer-events-none absolute right-1/3 top-1/2 h-[300px] w-[300px] rounded-full bg-[#FF9EC4]/[0.07] blur-[110px]" />

      <div className="relative mx-auto grid min-h-screen max-w-[1240px] items-center gap-10 px-6 py-10 lg:grid-cols-[1.25fr_1fr] lg:gap-16 lg:px-10">
        <section className="fade-in">
          <p className="font-display text-[26px] font-semibold tracking-tight">Curriculum<span className="text-accent-cyan">Lens</span></p>
          <h1 className="mt-6 font-display text-[34px] font-semibold leading-[1.1] tracking-tight sm:text-[46px]">
            From your <span className="bg-gradient-to-r from-[#56D9F5] to-[#648BFF] bg-clip-text text-transparent">syllabus</span><br />
            to your <span className="bg-gradient-to-r from-[#A78BFA] to-[#FF9EC4] bg-clip-text text-transparent">first job</span>, one semester at a time.
          </h1>
          <p className="mt-4 max-w-[560px] text-[15px] leading-relaxed text-text-secondary">
            CurriculumLens maps every VTU course outcome against what employers and career roadmaps ask for. It shows each student the skills their syllabus won’t teach them, and counts a skill only once a mentor has verified it.
          </p>
          <div className="mt-6 hidden max-w-[640px] sm:block"><CrystalPath /></div>
          <dl className="mt-4 grid max-w-[640px] grid-cols-2 gap-3 sm:grid-cols-4">
            {[['292', 'VTU courses'], ['1,174', 'course outcomes'], ['47', 'job postings'], ['9', 'career roles']].map(([n, l]) => (
              <div key={l} className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 backdrop-blur">
                <dt className="sr-only">{l}</dt>
                <dd><span className="block font-display text-xl font-semibold text-text-primary">{n}</span><span className="text-xs text-text-secondary">{l}</span></dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="fade-in w-full max-w-[440px] justify-self-center lg:justify-self-end" style={{ animationDelay: '120ms' }}>
          <div className="rounded-2xl bg-gradient-to-br from-[#56D9F5]/60 via-[#A78BFA]/35 to-[#FF9EC4]/50 p-px shadow-[0_0_60px_-12px_rgba(86,217,245,0.35)]">
            <form onSubmit={submit} className="rounded-2xl bg-[#0A1120]/95 p-7 backdrop-blur-xl" noValidate>
              <h2 className="font-display text-2xl font-semibold">Sign in</h2>
              <p className="mt-1 text-sm text-text-secondary">Students sign in with their USN.</p>
              <div className="mt-6 space-y-4">
                <Field label="Username or USN" id="u">
                  <input id="u" autoComplete="username" placeholder="e.g. 1CR23CS001" className={inputCls} value={u} onChange={(e) => setU(e.target.value)} required />
                </Field>
                <Field label="Password" id="p" error={err}>
                  <div className="relative">
                    <input id="p" type={show ? 'text' : 'password'} autoComplete="current-password" className={cx(inputCls, 'pr-16')} value={p} onChange={(e) => setP(e.target.value)} required />
                    <button type="button" onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs text-text-secondary hover:text-text-primary">{show ? 'Hide' : 'Show'}</button>
                  </div>
                </Field>
                <button type="submit" disabled={busy || !u || !p}
                  className="h-11 w-full rounded-lg bg-gradient-to-r from-[#56D9F5] via-[#648BFF] to-[#A78BFA] font-semibold text-[#061018] shadow-[0_8px_30px_-8px_rgba(100,139,255,0.7)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
                  {busy ? 'Signing in…' : 'Sign in →'}
                </button>
              </div>
              <ul className="mt-7 space-y-3 border-t border-white/[0.07] pt-5">
                {PORTALS.map(([t, d, c]) => (
                  <li key={t} className="flex gap-3 text-sm">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: c, boxShadow: `0 0 10px ${c}` }} aria-hidden="true" />
                    <span><span className="font-medium text-text-primary">{t}</span><span className="text-text-secondary">: {d}</span></span>
                  </li>
                ))}
              </ul>
            </form>
          </div>
          <p className="mt-4 text-center text-xs text-text-muted">CMRIT Bengaluru · CodeRush 2.0</p>
        </section>
      </div>
    </main>
  )
}
