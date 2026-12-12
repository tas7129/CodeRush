import { Link } from 'react-router-dom'
import { cx } from '../../components/ui'
import { qs } from '../../lib/api'
import { STATE, SyllabusTag } from './SkillDetail'

/* roadmap.sh-style map: one spine running Semester 1 → 7, skills branching off either side.
   Every node is a button that opens the skill panel. */

export function SkillNode({ k, side, onOpen, isNext, behind, plain }) {
  const st = STATE[k.state]
  return (
    <div className={cx('relative', side === 'left' ? 'md:pr-0' : '')}>
      {/* connector to the spine */}
      {!plain && <span aria-hidden="true" className={cx('absolute top-1/2 h-px w-6 border-t border-dashed border-accent-cyan/40 md:w-5',
        side === 'left' ? '-left-6 md:left-auto md:-right-5' : '-left-6 md:-left-5')} />}
      <button onClick={() => onOpen(k.id)}
        className={cx('group w-full rounded-xl border bg-surface-1/90 p-3 text-left transition hover:-translate-y-0.5 hover:bg-surface-2',
          st.ring, k.state === 'proven' && 'bg-success/[0.06]', isNext && 'ring-1 ring-accent-cyan/70')}
        aria-label={`${k.name}: ${st.label}. ${k.syllabus.label}.${isNext ? ' Recommended next.' : ''} Open details`}>
        <span className="flex items-start gap-2.5">
          <span aria-hidden="true" className={cx('mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs font-bold', st.ring, st.text, st.bg)}>{st.icon}</span>
          <span className="min-w-0 flex-1">
            <span className="flex items-start justify-between gap-2">
              <span className="font-medium leading-snug text-text-primary group-hover:text-accent-cyan">{k.name}</span>
              {isNext && <span className="shrink-0 rounded bg-accent-cyan/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-cyan">Next</span>}
            </span>
            <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className={cx('text-xs font-medium', st.text)}>{st.label}</span>
              <span className="text-text-muted" aria-hidden="true">·</span>
              <SyllabusTag sy={k.syllabus} />
              {behind && <span className="rounded-md border border-warning/40 px-1.5 py-0.5 text-[11px] font-medium text-warning">Catch up</span>}
            </span>
          </span>
        </span>
      </button>
    </div>
  )
}

function Milestone({ s, roleId, linkSyllabus }) {
  const when = { past: 'Done', current: 'You are here', upcoming: 'Upcoming' }[s.when]
  const c = s.counts
  const left = c.todo + c.changes
  return (
    <div className="relative flex md:justify-center">
      <div className={cx('relative z-10 ml-0 inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-full border px-4 py-2',
        s.when === 'current' ? 'border-accent-cyan bg-[#0b2033] shadow-[0_0_24px_rgba(86,217,245,0.25)]' : 'border-border-subtle bg-surface-2')}>
        <span className="font-display text-base font-semibold text-text-primary">Semester {s.semester}</span>
        <span className={cx('text-xs font-medium', s.when === 'current' ? 'text-accent-cyan' : 'text-text-muted')}>{s.semester === 7 ? 'Specialisation · ' : `Year ${s.year} · `}{when}</span>
        {s.skills.length > 0 && <span className="text-xs text-text-secondary">{left ? `${left} to prove` : 'All proven ✓'}{c.sent ? ` · ${c.sent} sent` : ''}</span>}
        {linkSyllabus && <Link to={`/student/semester/${s.semester}${qs({ role: roleId })}`} className="text-xs text-accent-cyan hover:underline">Courses →</Link>}
      </div>
    </div>
  )
}

export default function SkillMap({ map, onOpen, linkSyllabus = true }) {
  const nextIds = new Set(map.next_steps.map((n) => n.id))
  return (
    <ol className="relative space-y-6" aria-label={`${map.role.name} roadmap, Semester 1 to 7`}>
      {/* spine */}
      <span aria-hidden="true" className="absolute bottom-4 left-4 top-4 w-0.5 rounded bg-gradient-to-b from-accent-cyan/70 via-accent-violet/50 to-[#ff9ec4]/50 md:left-1/2 md:-translate-x-1/2" />
      {map.semesters.map((s) => (
        <li key={s.semester} id={`sem-${s.semester}`} className="relative scroll-mt-24">
          <Milestone s={s} roleId={map.role.id} linkSyllabus={linkSyllabus} />
          {s.skills.length > 0 ? (
            <ul className="mt-4 grid gap-3 pl-10 md:grid-cols-2 md:gap-x-10 md:pl-0">
              {s.skills.map((k, i) => (
                <li key={k.id} className={cx(i % 2 ? 'md:col-start-2' : 'md:col-start-1')}>
                  <SkillNode k={k} side={i % 2 ? 'right' : 'left'} onOpen={onOpen} isNext={nextIds.has(k.id)} behind={s.when === 'past' && k.state !== 'proven'} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 pl-10 text-sm text-text-muted md:pl-0 md:text-center">No {map.role.name} skills fall in this semester.</p>
          )}
        </li>
      ))}
    </ol>
  )
}

export function NextSteps({ steps, onOpen, you = true }) {
  if (!steps.length) return <p className="text-sm text-text-secondary">Nothing pending right now. {you ? 'Every skill up to next semester is proven or with your mentor.' : ''}</p>
  return (
    <ol className="space-y-3">
      {steps.map((n, i) => (
        <li key={n.id} className="rounded-xl border border-border-subtle bg-surface-1/90 p-3.5">
          <div className="flex items-start gap-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-cyan/15 font-display text-sm font-semibold text-accent-cyan" aria-hidden="true">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-text-primary">{n.name} <span className="text-xs font-normal text-text-muted">· Sem {n.semester}</span></p>
              <p className="mt-1 text-sm text-text-secondary">{n.why}</p>
              {n.state !== 'changes' && n.topics.length > 0 && <p className="mt-2 text-sm"><span className="text-text-muted">Learn: </span><span className="text-text-primary">{n.topics.join(', ')}</span></p>}
              {n.state !== 'changes' && <p className="mt-1 text-sm"><span className="text-text-muted">Then: </span><span className="text-text-primary">{n.practice}</span></p>}
              {n.blocked_by.length > 0 && <p className="mt-1 text-xs text-warning">Learn {n.blocked_by.join(', ')} first.</p>}
              <button onClick={() => onOpen(n.id)} className="mt-2 text-sm font-medium text-accent-cyan hover:underline">{you ? (n.state === 'changes' ? 'See feedback and resend →' : 'Open skill →') : 'Open skill →'}</button>
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}

export function Legend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-text-secondary" aria-label="Legend">
      {Object.entries(STATE).map(([k, s]) => <li key={k} className="flex items-center gap-1.5"><span aria-hidden="true" className={cx('grid h-4 w-4 place-items-center rounded-full border text-[9px]', s.ring, s.text)}>{s.icon}</span>{s.label}</li>)}
      <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#ff9ec4]" aria-hidden="true" />Pink tag: the syllabus doesn’t teach it</li>
    </ul>
  )
}
