import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { Async, EmptyState, PageHeader, Select, cx } from '../../components/ui'
import { qs } from '../../lib/api'
import { useApi } from '../../lib/hooks'
import { Filters, useFilters } from './filters'
import { DOMAIN_COLORS } from './domainColors'

/* ---------- shared bits ---------- */

const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`

const SYL_CLS = {
  gap: 'text-[#ff9ec4] border-[#ff9ec4]/40', covered: 'text-accent-cyan border-accent-cyan/40', elective_only: 'text-accent-violet border-accent-violet/40',
  partial: 'text-text-secondary border-border-subtle', not_published: 'text-text-muted border-border-subtle', unknown: 'text-text-muted border-border-subtle',
}
function SylChip({ x }) {
  return <span className={cx('inline-flex rounded-md border px-1.5 py-0.5 text-[11px] font-medium', SYL_CLS[x.syllabus_state])}>{x.syllabus}{x.courses?.[0] && x.syllabus_state !== 'gap' ? `: ${x.courses[0].code}` : ''}</span>
}

function GapItem({ x, compact }) {
  const pct = Math.round((100 * x.lacking) / Math.max(1, x.due))
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="font-medium text-text-primary">{x.name}</span>
        <span className="text-sm text-text-secondary"><span className="font-semibold text-text-primary">{x.lacking} of {x.due}</span> {x.due === 1 ? 'student lacks' : 'students lack'} it</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden="true"><div className="h-full rounded-full bg-[#ff9ec4]/80" style={{ width: `${pct}%` }} /></div>
      <div className="mt-2 flex flex-wrap items-center gap-2"><SylChip x={x} /></div>
      {!compact && <p className="mt-1.5 text-sm text-text-secondary"><span className="font-medium text-text-primary">What to do: </span>{x.action}</p>}
      {compact && <details className="mt-1.5 text-sm"><summary className="cursor-pointer text-accent-cyan">What to do</summary><p className="mt-1 text-text-secondary">{x.action}</p></details>}
    </li>
  )
}

/* ---------- 1. Dashboard ---------- */

function Bar({ p, e }) {
  const pct = e ? Math.round((100 * p) / e) : 0
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-3" aria-hidden="true"><span className="block h-full rounded-full bg-success" style={{ width: `${pct}%` }} /></span>
      <span className="whitespace-nowrap tabular text-text-secondary">{e ? `${p}/${e} (${pct}%)` : 'No roles chosen'}</span>
    </span>
  )
}

function BatchTable({ b }) {
  const [open, setOpen] = useState({})
  return (
    <section className="rounded-2xl border border-border-subtle bg-surface-1/80">
      <h3 className="border-b border-border-subtle px-4 py-3 font-display text-base font-semibold">Batch {b.batch} <span className="font-sans text-sm font-normal text-text-secondary">· graduating {b.batch} · Semester {b.semester} · {pl(b.students, 'student')}</span></h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-left text-xs text-text-secondary">
            <tr><th scope="col" className="px-4 py-2 font-medium">Branch</th><th scope="col" className="px-4 py-2 font-medium">Skills proven so far</th><th scope="col" className="px-4 py-2 font-medium">Most students lack</th></tr>
          </thead>
          <tbody>
            {b.branches.map((br) => (
              <Fragment key={br.branch}>
                <tr className="border-t border-border-subtle/60">
                  <th scope="row" className="px-4 py-2 text-left font-medium">
                    <button onClick={() => setOpen((o) => ({ ...o, [br.branch]: !o[br.branch] }))} aria-expanded={!!open[br.branch]} className="flex items-center gap-2 hover:text-accent-cyan">
                      <span aria-hidden="true" className="w-3 text-text-muted">{open[br.branch] ? '▾' : '▸'}</span>{br.branch}<span className="whitespace-nowrap text-xs font-normal text-text-muted">{pl(br.students, 'student')}</span>
                    </button>
                  </th>
                  <td className="px-4 py-2"><Bar p={br.proven} e={br.expected} /></td>
                  <td className="px-4 py-2 text-text-secondary">{br.biggest_gap ? <>{br.biggest_gap.name} <span className="text-text-muted">({br.biggest_gap.students} of {br.students})</span></> : '—'}</td>
                </tr>
                {open[br.branch] && br.rows.map((r) => (
                  <tr key={r.id} className="text-xs">
                    <th scope="row" className="py-1.5 pl-11 pr-4 text-left font-normal">
                      <Link to={`/placement/students/${r.id}`} className="text-text-primary hover:text-accent-cyan hover:underline">{r.name || 'Profile incomplete'}</Link>
                      <span className="ml-2 font-mono text-[10px] text-text-muted">{r.usn}</span>
                    </th>
                    <td className="px-4 py-1.5"><Bar p={r.proven} e={r.expected} /></td>
                    <td className="px-4 py-1.5 text-text-secondary">{r.roles.join(', ') || 'No roles chosen'}</td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function PlacementDashboard() {
  const [f, set] = useFilters()
  const q = useApi(`/api/placement/overview${qs(f)}`)
  return (
    <div className="fade-in">
      <PageHeader eyebrow="Placement Cell" title="Dashboard" description="Students by graduating batch and branch, how far they’ve got with the skills their chosen roles need, and the skills most students in each role still lack, with what to do about them." />
      <div className="mb-5"><Filters f={f} set={set} /></div>
      <Async q={q} rows={5}>
        {(d) => !d.students ? <EmptyState title="No students match these filters" /> : (
          <div className="space-y-8">
            <section>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold">Students by batch and branch</h2>
                  <p className="text-sm text-text-secondary">{d.rule} Click a branch to list its students.</p>
                </div>
              </div>
              <div className="grid gap-5 xl:grid-cols-2">{d.tree.map((b) => <BatchTable key={b.batch} b={b} />)}</div>
            </section>
            <section>
              <h2 className="font-display text-lg font-semibold">Most common skill gaps, by role</h2>
              <p className="mb-4 text-sm text-text-secondary">Skills that students who chose each role should have by now but haven’t proven, with whether the syllabus teaches them.</p>
              <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">
                {d.common_gaps.map((g) => (
                  <section key={g.role} className="rounded-2xl border border-border-subtle bg-surface-1/80 p-4">
                    <h3 className="flex items-center gap-2 font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: DOMAIN_COLORS[g.role] }} aria-hidden="true" />{g.role_name}<span className="text-xs font-normal text-text-muted">{pl(g.students, 'student')}</span></h3>
                    <ul className="mt-3 divide-y divide-border-subtle/60">{g.top.map((x) => <GapItem key={x.requirement} x={x} compact />)}</ul>
                  </section>
                ))}
              </div>
            </section>
          </div>
        )}
      </Async>
    </div>
  )
}

/* ---------- 2. Academic records: branch-wise students × subjects ---------- */

function ResultsTable({ t, branch }) {
  const sems = [...new Set(t.subjects.map((s) => s.semester))]
  return (
    <div className="relative overflow-x-auto rounded-xl border border-border-subtle">
      <table className="border-collapse text-xs">
        <caption className="px-3 py-2 text-left text-sm font-medium text-text-primary">{branch} · Batch {t.batch} · now in Semester {t.semester} · {t.students.length} students</caption>
        <thead className="bg-surface-2 text-text-secondary">
          <tr>
            <th scope="col" rowSpan={2} className="sticky left-0 z-10 min-w-[180px] bg-surface-2 px-3 py-2 text-left font-medium">Student</th>
            <th scope="col" rowSpan={2} className="px-2 py-2 font-medium">Passed</th>
            <th scope="col" rowSpan={2} className="min-w-[200px] max-w-[240px] px-2 py-2 text-left font-medium">Not passed</th>
            {sems.map((s) => <th key={s} scope="colgroup" colSpan={t.subjects.filter((x) => x.semester === s).length} className="border-l border-border-subtle px-2 py-1.5 font-medium">Sem {s}</th>)}
          </tr>
          <tr>{t.subjects.map((s, i) => <th key={s.code} scope="col" title={`${s.code}: ${s.title}`} className={cx('px-1.5 pb-1.5 font-mono text-[10px] font-normal', (i === 0 || t.subjects[i - 1].semester !== s.semester) && 'border-l border-border-subtle')}><abbr title={s.title} className="no-underline">{s.short}</abbr></th>)}</tr>
        </thead>
        <tbody>
          {t.students.map((r) => (
            <tr key={r.id} className="border-t border-border-subtle/60">
              <th scope="row" className="sticky left-0 z-10 bg-canvas px-3 py-1.5 text-left font-normal"><span className="text-text-primary">{r.name || 'Profile incomplete'}</span><span className="block font-mono text-[10px] text-text-muted">{r.usn}</span></th>
              <td className="px-2 text-center tabular">{r.passed}/{Object.keys(r.results).length}</td>
              <td className="max-w-[240px] px-2 py-1 text-[11px] leading-snug text-danger">{r.failed.length ? r.failed.join(', ') : <span className="text-success">None</span>}</td>
              {t.subjects.map((s, i) => {
                const v = r.results[s.code]
                return <td key={s.code} className={cx('px-1 text-center', (i === 0 || t.subjects[i - 1].semester !== s.semester) && 'border-l border-border-subtle/60', v === false && 'bg-danger/15')}>
                  {v === undefined ? <span className="text-text-muted">·</span> : v ? <span className="text-success" title="Passed">✓<span className="sr-only">Passed</span></span> : <span className="font-semibold text-danger" title="Not passed">✗<span className="sr-only">Not passed</span></span>}
                </td>
              })}
            </tr>
          ))}
          <tr className="border-t border-border-subtle bg-surface-1 text-text-secondary">
            <th scope="row" className="sticky left-0 z-10 bg-surface-1 px-3 py-1.5 text-left font-medium">Students not passed</th>
            <td /><td />
            {t.subjects.map((s, i) => <td key={s.code} className={cx('px-1 text-center tabular', (i === 0 || t.subjects[i - 1].semester !== s.semester) && 'border-l border-border-subtle/60', t.fail_counts[s.code] && 'font-semibold text-danger')}>{t.fail_counts[s.code] || ''}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

export function PlacementAcademics() {
  const [f, set] = useFilters()
  const q = useApi(`/api/placement/academics${qs({ batch: f.batch, branch: f.branch })}`)
  return (
    <div className="fade-in">
      <PageHeader eyebrow="Placement Cell" title="Academic records" description="VTU subject results for every student, one table per branch and batch. ✓ passed, ✗ not passed. Hover a subject code for its name." />
      <div className="mb-5 flex flex-wrap items-end gap-3"><Filters f={f} set={set} show={['batch', 'branch']} /></div>
      <Async q={q} rows={5}>
        {(d) => !d.branches.length ? <EmptyState title="No academic records in this view" /> : (
          <div className="space-y-8">
            {d.branches.map((b) => (
              <section key={b.branch}>
                <h2 className="mb-3 font-display text-xl font-semibold">{b.branch} <span className="text-sm font-normal text-text-secondary">· {b.students} students</span></h2>
                <div className="space-y-5">{b.tables.map((t) => <ResultsTable key={t.batch} t={t} branch={b.branch} />)}</div>
              </section>
            ))}
          </div>
        )}
      </Async>
    </div>
  )
}

/* ---------- 3. Domain mapping: students × required skills, per domain ---------- */

const CELL = {
  learnt: ['✓', 'text-success bg-success/15', 'Learnt'],
  sent: ['⧗', 'text-warning bg-warning/10', 'Proof sent'],
  changes: ['↺', 'text-danger bg-danger/10', 'Changes requested'],
  due: ['✗', 'text-[#ff9ec4] bg-[#ff9ec4]/[0.07]', 'Not learnt yet'],
  later: ['·', 'text-text-muted', 'Not due yet'],
}

function DomainTable({ t }) {
  return (
    <section id={`domain-${t.role}`} className="scroll-mt-20">
      <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: DOMAIN_COLORS[t.role] }} aria-hidden="true" />{t.role_name}<span className="text-sm font-normal text-text-secondary">· {t.students.length} students chose this</span></h2>
      {!t.students.length ? <p className="text-sm text-text-muted">No students in this view chose this role.</p> : (
        <div className="relative overflow-x-auto rounded-xl border border-border-subtle">
          <table className="border-collapse text-xs">
            <caption className="sr-only">{t.role_name}: students and required skills</caption>
            <thead className="bg-surface-2 text-text-secondary">
              <tr>
                <th scope="col" className="sticky left-0 z-10 min-w-[190px] bg-surface-2 px-3 py-2 text-left align-bottom font-medium">Student</th>
                <th scope="col" className="px-2 py-2 align-bottom font-medium">Learnt</th>
                {t.requirements.map((r) => <th key={r.id} scope="col" className="w-[92px] min-w-[92px] px-1.5 py-2 align-bottom font-medium leading-tight"><span className="block text-[10px] font-normal text-text-muted">Sem {r.semester}</span>{r.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {t.students.map((s) => (
                <tr key={s.id} className="border-t border-border-subtle/60">
                  <th scope="row" className="sticky left-0 z-10 bg-canvas px-3 py-1.5 text-left font-normal">
                    <Link to={`/placement/students/${s.id}?role=${t.role}`} className="text-text-primary hover:text-accent-cyan hover:underline">{s.name || s.usn}</Link>
                    <span className="block text-[10px] text-text-muted">{s.usn} · {s.branch} · Sem {s.semester}</span>
                  </th>
                  <td className="px-2 text-center tabular text-text-primary">{s.learnt}/{t.requirements.length}</td>
                  {t.requirements.map((r) => { const [g, c, label] = CELL[s.cells[r.id]]; return <td key={r.id} className={cx('text-center text-sm', c)} title={`${s.name}: ${r.name}, ${label}`}><span aria-hidden="true">{g}</span><span className="sr-only">{label}</span></td> })}
                </tr>
              ))}
              <tr className="border-t border-border-subtle bg-surface-1 text-text-secondary">
                <th scope="row" className="sticky left-0 z-10 bg-surface-1 px-3 py-1.5 text-left font-medium">Students who learnt it</th><td />
                {t.requirements.map((r) => <td key={r.id} className="text-center tabular">{t.learnt_by_skill[r.id]}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function DomainMapping() {
  const [f, set] = useFilters()
  const q = useApi(`/api/placement/domain-mapping${qs({ batch: f.batch, branch: f.branch })}`)
  return (
    <div className="fade-in">
      <PageHeader eyebrow="Placement Cell" title="Domain-wise skill mapping" description="One table per domain: the students who chose it, every skill it needs, and whether each student has learnt it. Learnt means a mentor approved their proof." />
      <div className="mb-5 flex flex-wrap items-end gap-3"><Filters f={f} set={set} show={['batch', 'branch']} /></div>
      <Async q={q} rows={5}>
        {(d) => (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-text-secondary">
              {Object.entries(CELL).map(([k, [g, c, label]]) => <span key={k} className="flex items-center gap-1.5"><span className={cx('grid h-5 w-5 place-items-center rounded text-sm', c)} aria-hidden="true">{g}</span>{label}</span>)}
            </div>
            <nav aria-label="Domains" className="flex flex-wrap gap-2">
              {d.tables.map((t) => <a key={t.role} href={`#domain-${t.role}`} className="rounded-full border border-border-subtle px-3 py-1 text-sm text-text-secondary hover:text-text-primary">{t.role_name} · {t.students.length}</a>)}
            </nav>
            {d.tables.map((t) => <DomainTable key={t.role} t={t} />)}
          </div>
        )}
      </Async>
    </div>
  )
}

/* ---------- 4. Department-wide gaps ---------- */

export function DepartmentGaps() {
  const [f, set] = useFilters()
  const q = useApi(`/api/placement/department-gaps${qs({ batch: f.batch, branch: f.branch })}`)
  const [dept, setDept] = useState('')
  return (
    <div className="fade-in">
      <PageHeader eyebrow="Placement Cell" title="Department-wide gaps" description="For each department, domain by domain: the skills most commonly lacking across its students and what to work on." />
      <Async q={q} rows={5}>
        {(d) => {
          const cur = dept || d.departments[0]?.branch
          const x = d.departments.find((y) => y.branch === cur)
          return (
            <div>
              <div className="mb-5 flex flex-wrap items-end gap-3">
                <Filters f={f} set={set} show={['batch']} />
                <Select label="Department" value={cur || ''} onChange={setDept} options={d.departments.map((y) => ({ value: y.branch, label: `${y.branch} (${y.students})` }))} />
              </div>
              {!x ? <EmptyState title="No students in this view" /> : (
                <div className="space-y-5">
                  <section className="rounded-2xl border border-accent-cyan/25 bg-[#0a1726]/90 p-5">
                    <h2 className="font-display text-lg font-semibold">{x.branch}: where to focus</h2>
                    <p className="mt-1 text-sm text-text-secondary">{x.students} students. {d.rule}</p>
                    <ol className="mt-3 space-y-1.5 text-sm">
                      {x.top.map((t, i) => <li key={t.name}><span className="font-semibold text-text-primary">{i + 1}. {t.name}</span><span className="text-text-secondary">: {t.lacking} of {t.due} lack it · {t.syllabus.toLowerCase()}</span></li>)}
                    </ol>
                    {x.not_taught_among_top > 0 && <p className="mt-3 text-sm text-[#ff9ec4]">{x.not_taught_among_top} of the gaps below aren’t taught anywhere in the {x.branch} syllabus. Those need workshops or value-added courses, not just more proof.</p>}
                  </section>
                  <div className="grid gap-5 lg:grid-cols-2">
                    {x.domains.map((dm) => (
                      <section key={dm.role} className="rounded-2xl border border-border-subtle bg-surface-1/80 p-4">
                        <h3 className="flex items-center gap-2 font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: DOMAIN_COLORS[dm.role] }} aria-hidden="true" />{dm.role_name}<span className="text-xs font-normal text-text-muted">{pl(dm.students, 'student')}</span></h3>
                        {dm.lacking.length ? <ul className="mt-3 divide-y divide-border-subtle/60">{dm.lacking.map((g) => <GapItem key={g.requirement} x={g} />)}</ul>
                          : <p className="mt-2 text-sm text-text-muted">No gaps: everything due is proven.</p>}
                      </section>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        }}
      </Async>
    </div>
  )
}
