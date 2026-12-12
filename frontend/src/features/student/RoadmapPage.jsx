import { Suspense, lazy, useMemo } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Async, Button, EmptyState, PageHeader, Tabs, cx } from '../../components/ui'
import { qs } from '../../lib/api'
import { useApi, useMediaQuery, useReducedMotion, useSoundPref, webglAvailable } from '../../lib/hooks'
import { crystal, whoosh } from '../../lib/sound'

const CrystalRoadmap = lazy(() => import('./CrystalRoadmap'))

export function RoleSwitcher({ roles, value, onChange }) {
  if (!roles?.length) return null
  return <Tabs label="Career role" value={value} onChange={onChange} tabs={roles.map((r) => ({ value: r.id, label: r.name }))} />
}

export function SoundToggle() {
  const [on, setOn] = useSoundPref()
  return (
    <button onClick={() => setOn(!on)} aria-pressed={on} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border-subtle bg-surface-1/80 px-3 text-sm text-text-secondary hover:text-text-primary">
      <span aria-hidden="true">{on ? '🔊' : '🔈'}</span>Sound {on ? 'on' : 'off'}
    </button>
  )
}

export function ProgressBar({ p, you = true }) {
  const seg = [['proven', p.proven, 'bg-success'], ['sent', p.sent, 'bg-warning'], ['changes', p.changes, 'bg-danger'], ['todo', p.todo, 'bg-surface-3']]
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-lg font-semibold text-text-primary"><span className="text-success">{p.proven}</span> of {p.total} skills proven</p>
        <p className="text-sm text-text-secondary">
          {p.sent > 0 && <>{p.sent} with {you ? 'your' : 'the'} mentor · </>}
          {p.changes > 0 && <span className="text-danger">{p.changes} need changes · </span>}
          {p.not_taught} not taught by the syllabus
        </p>
      </div>
      <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-surface-3" role="img" aria-label={`${p.proven} proven, ${p.sent} sent, ${p.changes} need changes, ${p.todo} not proven, out of ${p.total}`}>
        {seg.map(([k, n, c]) => n > 0 && <span key={k} className={c} style={{ width: `${(100 * n) / p.total}%` }} />)}
      </div>
      {p.behind.length > 0 && (
        <p className="mt-2 text-sm text-warning">{p.behind.length} skill{p.behind.length > 1 ? 's' : ''} from earlier semesters {p.behind.length > 1 ? 'aren’t' : 'isn’t'} proven yet{p.behind.length <= 4 ? `: ${p.behind.join(', ')}` : ''}.</p>
      )}
    </div>
  )
}

/* Phones / no WebGL: the same timeline as a vertical list of semester cards */
function SemesterCards({ semesters, current, onOpen }) {
  return (
    <ol className="space-y-3 px-4 py-4">
      {semesters.map((s) => {
        const left = s.counts.todo + s.counts.changes
        return (
          <li key={s.semester}>
            <button onClick={() => onOpen(s.semester)}
              className={cx('flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-4 text-left backdrop-blur',
                s.semester === current ? 'border-accent-cyan bg-[#0b2033]/90 shadow-[0_0_24px_rgba(86,217,245,0.2)]' : 'border-white/10 bg-[#060c18cc]')}>
              <span>
                <span className="block font-display text-lg font-semibold">Semester {s.semester}</span>
                <span className={cx('text-xs', s.semester === current ? 'text-accent-cyan' : 'text-text-muted')}>{s.semester === 7 ? 'Specialisation' : `Year ${s.year}`} · {{ past: 'Done', current: 'You are here', upcoming: 'Upcoming' }[s.when]}</span>
              </span>
              <span className={cx('text-sm', left ? 'text-[#ff9ec4]' : 'text-success')}>{left ? `${left} to prove` : s.skills.length ? 'All proven ✓' : 'No skills'} →</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

/* Student home: the full-screen crystal timeline and nothing else. Clicking a semester opens its roadmap. */
export default function RoadmapPage() {
  const [sp, setSp] = useSearchParams()
  const role = sp.get('role') || ''
  const skill = sp.get('skill')
  const q = useApi(`/api/student/roadmap${role ? `?role=${role}` : ''}`)
  const profile = useApi('/api/student/profile')
  const nav = useNavigate()
  const reduced = useReducedMotion()
  const [soundOn] = useSoundPref()
  const sm = useMediaQuery('(max-width: 639px)')
  const md = useMediaQuery('(max-width: 1023px)')
  const gl = useMemo(() => webglAvailable(), [])
  return (
    <Async q={q} rows={4}>
      {(d) => {
        if (d.needs_roles || profile.data?.profile_complete === false) {
          return (
            <div className="fade-in">
              <PageHeader eyebrow="Welcome" title="Set up your career roadmap" description="Add your details and pick up to three career roles. Your timeline then shows every semester; open one to see the skills each role needs that semester, what your syllabus already teaches, and what you need to learn on your own." />
              <EmptyState title={profile.data?.profile_complete === false ? 'Your profile is incomplete' : 'No career roles chosen yet'}
                action={<Button onClick={() => nav('/student/profile')}>Complete profile and choose roles</Button>}>
                You can change your roles at any time. Skills you’ve proven are kept when you change roles.
              </EmptyState>
            </div>
          )
        }
        const m = d.map
        if (skill) {   // old deep links to a skill: send them to that skill's semester
          const k = m.semesters.flatMap((x) => x.skills).find((x) => x.id === skill)
          if (k) return <Navigate to={`/student/semester/${k.semester}?${new URLSearchParams({ role: d.role.id, skill })}`} replace />
        }
        const openSem = (n) => nav(`/student/semester/${n}${qs({ role: d.role.id })}`)
        const crystals = m.semesters.map((s) => ({ semester: s.semester, requirements: s.skills.length, gaps: s.counts.todo + s.counts.changes, awaiting: s.counts.sent, verified: s.counts.proven }))
        const next = m.next_steps[0]
        return (
          <section className={cx('fade-in relative -mx-4 -my-6 lg:-mx-6 lg:-my-8', !sm && 'h-[calc(100dvh-3.5rem)] overflow-hidden')} aria-label="Semester timeline">
            {/* header: laid over the 3D scene on larger screens, in normal flow on phones */}
            <div className={cx('pointer-events-none z-10 px-4 pt-5 lg:px-8', sm ? 'relative pb-2' : 'absolute inset-x-0 top-0 bg-gradient-to-b from-[#050911] via-[#050911cc] to-transparent pb-10')}>
              <div className="pointer-events-auto flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.16em] text-accent-cyan">{d.programme} · VTU {d.scheme} scheme · You’re in Semester {d.current_semester}</p>
                  <h1 className="mt-1 font-display text-2xl font-semibold sm:text-3xl">Your {d.role.name} journey</h1>
                  <p className="mt-1 text-sm text-text-secondary"><span className="text-success">{m.progress.proven}</span> of {m.progress.total} skills proven{m.progress.changes ? <> · <span className="text-danger">{m.progress.changes} need changes</span></> : ''}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {d.roles.length > 1 && <RoleSwitcher roles={d.roles} value={d.role.id} onChange={(id) => setSp({ role: id })} />}
                  {gl && !sm && <SoundToggle />}
                </div>
              </div>
            </div>

            {gl && !sm ? (
              <Suspense fallback={<div className="grid h-full place-items-center text-sm text-text-muted" role="status">Loading your timeline…</div>}>
                <CrystalRoadmap semesters={crystals} current={d.current_semester} reduced={reduced} visible={md ? 3 : 4}
                  sound={{ on: soundOn, crystal, whoosh }} onOpen={openSem} />
              </Suspense>
            ) : (
              <div className={sm ? '' : 'h-full overflow-y-auto pb-28 pt-36'}><SemesterCards semesters={m.semesters} current={d.current_semester} onOpen={openSem} /></div>
            )}

            {/* overlay footer */}
            <div className={cx('pointer-events-none z-10 flex flex-col items-center gap-2 px-4 text-center', sm ? 'pb-8' : 'absolute inset-x-0 bottom-12')}>
              {gl && !sm && <p className="text-xs text-text-muted">Scroll, swipe or use ← → to move along the timeline · click a semester to open its roadmap</p>}
              {next && (
                <button onClick={() => nav(`/student/semester/${next.semester}?${new URLSearchParams({ role: d.role.id, skill: next.id })}`)}
                  className="pointer-events-auto rounded-full border border-accent-cyan/40 bg-[#060c18e6] px-4 py-1.5 text-sm text-text-secondary backdrop-blur hover:border-accent-cyan hover:text-text-primary">
                  Next up: <span className="font-medium text-text-primary">{next.name}</span> · Sem {next.semester} →
                </button>
              )}
            </div>
          </section>
        )
      }}
    </Async>
  )
}
