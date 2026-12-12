import { Link } from 'react-router-dom'
import { Async, EmptyState, PageHeader, cx } from '../../components/ui'
import { qs } from '../../lib/api'
import { useApi } from '../../lib/hooks'
import { ProgressBar } from './RoadmapPage'

function Hud({ title, children, className, sub }) {
  return (
    <section className={cx('hud-panel p-5', className)}>
      <h2 className="font-display text-[13px] font-semibold uppercase tracking-[0.14em] text-accent-cyan">{title}</h2>
      {sub && <p className="mt-1 text-sm text-text-secondary">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Chips({ items, tone, empty }) {
  if (!items.length) return <p className="text-sm text-text-muted">{empty}</p>
  const cls = { proven: 'border-success/40 text-success', sent: 'border-warning/40 text-warning', changes: 'border-danger/40 text-danger', todo: 'border-border-subtle text-text-primary' }[tone]
  return <ul className="flex flex-wrap gap-1.5">{items.map((n) => <li key={n} className={cx('rounded-md border px-2 py-0.5 text-[13px]', cls)}>{n}</li>)}</ul>
}

/* Skills proven each semester; every bar lists the skills behind its number. Years group the semesters. */
function Timeline({ semesters, years }) {
  const max = Math.max(1, ...semesters.map((s) => s.count))
  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-[560px] gap-3">
        {years.map((y) => {
          const ss = semesters.filter((s) => s.year === y.year)
          return (
            <div key={y.year} className="flex-1" style={{ flexGrow: ss.length }}>
              <div className="flex items-end gap-3">
                {ss.map((s) => (
                  <div key={s.semester} className="flex h-[150px] flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="font-mono text-sm text-text-primary">{s.count}</span>
                    <div className={cx('w-full max-w-[56px] rounded-t border', s.in_progress ? 'border-dashed border-accent-cyan/60 bg-accent-cyan/10' : 'border-accent-cyan/60 bg-accent-cyan/30')}
                      style={{ height: `${Math.max(4, (s.count / max) * 96)}px` }} aria-hidden="true" />
                    <span className="text-xs text-text-secondary">Sem {s.semester}{s.in_progress ? ' (now)' : ''}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 border-t border-border-subtle pt-1.5 text-center text-xs text-text-muted">{y.year === 4 ? 'Sem 7' : `Year ${y.year}`} · {y.count} proven</p>
            </div>
          )
        })}
      </div>
      <dl className="mt-5 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {semesters.map((s) => (
          <div key={s.semester} className="flex gap-3 text-sm">
            <dt className="w-14 shrink-0 text-text-muted">Sem {s.semester}</dt>
            <dd className={s.skills.length ? 'text-text-primary' : 'text-text-muted'}>{s.skills.length ? s.skills.join(', ') : 'None'}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export default function StatsPage({ studentId }) {
  const q = useApi(`/api/student/stats${qs({ student: studentId })}`)
  const you = !studentId
  return (
    <Async q={q} rows={6}>
      {(d) => (
        <div className="fade-in">
          {you && <PageHeader eyebrow="Statistics" title="Your progress" description="Which skills you’ve proven, when, and what your subjects have taught you towards your roles. Only skills your mentor approved are counted." />}
          {!d.roles.length ? (
            <EmptyState title="No roles chosen yet" action={you && <Link to="/student/profile" className="text-accent-cyan hover:underline">Choose roles →</Link>}>Pick up to three career roles to see progress here.</EmptyState>
          ) : (
            <div className="space-y-5">
              <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
                <Hud title="Skills proven each semester" sub={`${d.total_proven} proven in total${d.waiting ? `, ${d.waiting} with ${you ? 'your' : 'the'} mentor` : ''}.`}>
                  <Timeline semesters={d.semesters} years={d.years} />
                </Hud>
                <Hud title={you ? 'Your pace' : 'Pace'} sub="Compares your last two finished semesters.">
                  <p className={cx('font-display text-2xl font-semibold', { up: 'text-success', down: 'text-warning', same: 'text-text-primary', not_enough: 'text-text-secondary' }[d.trend])}>
                    {{ up: '▲ Speeding up', down: '▼ Slowing down', same: '■ Holding steady', not_enough: 'Not enough data yet' }[d.trend]}
                  </p>
                  <p className="mt-2 text-sm text-text-primary">{you ? d.comparison : d.comparison.replace(/^You /, 'They ').replace('Your best', 'Their best')}</p>
                  {d.now && <p className="mt-2 text-sm text-text-secondary">{d.now}</p>}
                  {d.trend === 'down' && you && <p className="mt-3 text-sm text-text-secondary">Each semester on your <Link to="/student" className="text-accent-cyan hover:underline">timeline</Link> lists what to work on.</p>}
                </Hud>
              </div>

              <section>
                <h2 className="mb-3 font-display text-lg font-semibold">By role</h2>
                <div className="grid gap-5 xl:grid-cols-2">
                  {d.roles.map((r) => (
                    <Hud key={r.role.id} title={r.role.name}>
                      <ProgressBar p={r.progress} you={you} />
                      <div className="mt-4 space-y-3">
                        <div><h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-text-muted">Proven</h3><Chips items={r.proven} tone="proven" empty="None yet." /></div>
                        {(r.sent.length > 0 || r.changes.length > 0) && (
                          <div><h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-text-muted">With {you ? 'your' : 'the'} mentor</h3>
                            <div className="flex flex-wrap gap-1.5"><Chips items={r.sent} tone="sent" empty="" /><Chips items={r.changes.map((n) => `${n} (changes asked)`)} tone="changes" empty="" /></div></div>
                        )}
                        <div>
                          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-text-muted">Work on next</h3>
                          {r.next.length ? (
                            <ul className="flex flex-wrap gap-1.5">{r.next.map((n) => (
                              <li key={n.id}>{you ? <Link to={`/student/semester/${n.semester}?${new URLSearchParams({ role: r.role.id, skill: n.id })}`} className="inline-block rounded-md border border-accent-cyan/40 px-2 py-0.5 text-[13px] text-accent-cyan hover:bg-accent-cyan/10">{n.name} →</Link>
                                : <span className="inline-block rounded-md border border-border-subtle px-2 py-0.5 text-[13px]">{n.name}</span>}</li>
                            ))}</ul>
                          ) : <p className="text-sm text-text-muted">Nothing pending up to next semester.</p>}
                        </div>
                      </div>
                    </Hud>
                  ))}
                </div>
              </section>

              <Hud title="What your subjects taught you" sub="Each finished subject, the role skills its course outcomes teach, and whether they’re proven. Passing a subject doesn’t prove a skill by itself.">
                {d.subjects.length ? (
                  <ul className="divide-y divide-border-subtle/60">
                    {d.subjects.map((s) => (
                      <li key={s.code} className="grid gap-2 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:gap-6">
                        <div>
                          <p className="font-medium text-text-primary">{s.title}</p>
                          <p className="text-xs text-text-muted">{s.code} · Sem {s.semester}{s.elective ? ' · elective' : ''}{s.result ? <> · <span className={s.result === 'Passed' ? 'text-success' : 'text-danger'}>{s.result}</span></> : ''}</p>
                        </div>
                        <div>
                          <p className="mb-1 text-xs text-text-secondary">{s.proven === s.total ? `All ${s.total} proven` : `${s.proven} of ${s.total} proven`}</p>
                          <ul className="flex flex-wrap gap-1.5">
                            {s.skills.map((k) => <li key={k.id} className={cx('rounded-md border px-2 py-0.5 text-[13px]', k.proven ? 'border-success/40 text-success' : 'border-border-subtle text-text-primary')}>{k.proven ? '✓ ' : ''}{k.name}</li>)}
                          </ul>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-text-muted">None of your finished subjects clearly teaches a skill from your chosen roles.</p>}
              </Hud>
            </div>
          )}
        </div>
      )}
    </Async>
  )
}
