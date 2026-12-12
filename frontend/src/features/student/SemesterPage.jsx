import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { Async, Drawer, Tag, cx } from '../../components/ui'
import { qs } from '../../lib/api'
import { useApi } from '../../lib/hooks'
import { ProgressBar, RoleSwitcher } from './RoadmapPage'
import SkillMap, { Legend } from './SkillMap'
import { SkillDetail } from './SkillDetail'

/* NBA programme outcomes (graduate attributes) used by VTU CO–PO tables; names shown as header tooltips */
const PO_NAMES = {
  PO1: 'Engineering knowledge', PO2: 'Problem analysis', PO3: 'Design / development of solutions', PO4: 'Conduct investigations of complex problems',
  PO5: 'Modern tool usage', PO6: 'The engineer and society', PO7: 'Environment and sustainability', PO8: 'Ethics', PO9: 'Individual and team work',
  PO10: 'Communication', PO11: 'Project management and finance', PO12: 'Life-long learning',
}
const BLOOM = { 1: ['Remember', 'bg-slate-500/20 text-slate-300'], 2: ['Understand', 'bg-sky-500/15 text-sky-300'], 3: ['Apply', 'bg-cyan-500/15 text-cyan-300'],
  4: ['Analyse', 'bg-violet-500/15 text-violet-300'], 5: ['Evaluate', 'bg-fuchsia-500/15 text-fuchsia-300'], 6: ['Create', 'bg-pink-500/15 text-pink-300'] }

function parseCopo(o) {
  if (o.copo_borrowed) return [o.copo_borrowed, 'borrowed']
  if (!o.copo_vtu) return [null, null]
  const m = {}
  for (const part of o.copo_vtu.split(/[,;]/)) { const [k, v] = part.split(':').map((x) => x.trim()); if (k && v) m[k.toUpperCase()] = Number(v) || v }
  return [m, 'vtu']
}
const poSort = (a, b) => (a.startsWith('PSO') - b.startsWith('PSO')) || (parseInt(a.replace(/\D/g, '')) - parseInt(b.replace(/\D/g, '')))

function CourseCard({ c, open, onToggle, skills }) {
  const rows = c.outcomes.map((o) => ({ o, copo: parseCopo(o) }))
  const pos = [...new Set(rows.flatMap((r) => Object.keys(r.copo[0] || {})))].sort(poSort)
  const fullPos = pos.length ? [...new Set([...Object.keys(PO_NAMES), ...pos])].sort(poSort) : []
  const borrowed = rows.some((r) => r.copo[1] === 'borrowed')
  const hasCopo = pos.length > 0
  return (
    <li className={cx('overflow-hidden rounded-2xl border bg-surface-1/90', open ? 'border-accent-cyan/50' : 'border-border-subtle')}>
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left hover:bg-surface-2/60">
        <span className="min-w-0">
          <span className="font-mono text-xs text-text-muted">{c.code}</span>
          <span className="block font-display text-lg font-semibold text-text-primary">{c.title}</span>
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            <Tag>{c.category}</Tag>{c.credits && <Tag>{c.credits} credits</Tag>}
            {c.elective && <Tag className="text-accent-violet">Elective / choice</Tag>}
            <Tag className={c.outcomes.length ? 'text-text-primary' : ''}>{c.outcomes.length} course outcomes</Tag>
            {hasCopo ? <Tag className="border-accent-cyan/50 text-accent-cyan">CO–PO mapped{borrowed ? ' (borrowed)' : ''}</Tag> : c.outcomes.length > 0 && <Tag>No CO–PO published</Tag>}
          </span>
          {skills.length > 0 && <span className="mt-2 block text-sm text-text-secondary">Builds your skills: {skills.map((k, i) => <span key={k.id}>{i ? ', ' : ''}<span className={k.state === 'proven' ? 'text-success' : 'text-text-primary'}>{k.name}{k.state === 'proven' ? ' ✓' : ''}</span></span>)}</span>}
        </span>
        <span aria-hidden="true" className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border-subtle text-text-secondary">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="space-y-5 border-t border-border-subtle px-5 py-5">
          {c.objectives.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted">Course objectives</h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-text-secondary">{c.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul>
            </div>
          )}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted">Course outcomes, Bloom’s level{hasCopo ? ' and CO–PO mapping' : ''}</h4>
            {c.outcomes.length ? (
              <div className="relative mt-2 overflow-x-auto rounded-xl border border-border-subtle">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead className="bg-surface-2 text-xs text-text-secondary">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">CO</th>
                      <th scope="col" className="min-w-[260px] px-3 py-2 font-medium">Students will be able to…</th>
                      <th scope="col" className="px-3 py-2 font-medium">Bloom’s level</th>
                      {fullPos.map((p) => <th key={p} scope="col" title={PO_NAMES[p] || p} className="w-10 px-1 py-2 text-center font-mono text-[11px] font-medium">{p}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ o, copo }) => {
                      const b = BLOOM[o.bloom_level]
                      return (
                        <tr key={o.co} className="border-t border-border-subtle/60 align-top">
                          <th scope="row" className="px-3 py-2 font-mono text-xs text-text-primary">{o.co}</th>
                          <td className="px-3 py-2 text-text-primary">{o.text}</td>
                          <td className="whitespace-nowrap px-3 py-2">{b ? <span className={cx('rounded-md px-2 py-0.5 text-xs font-medium', b[1])} title={o.bloom_method}>L{o.bloom_level} {b[0]}</span> : <span className="text-text-muted">Not stated</span>}</td>
                          {fullPos.map((p) => {
                            const v = copo[0]?.[p]
                            return <td key={p} className="px-1 py-2 text-center font-mono text-xs" style={v ? { background: `rgba(86,217,245,${0.12 + 0.18 * Number(v)})`, color: '#F2F6FC' } : undefined}>{v || <span className="text-text-muted/50">·</span>}</td>
                          })}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : <p className="mt-1 text-sm text-text-muted">{c.outcome_status}</p>}
            {hasCopo && <p className="mt-2 text-xs text-text-muted">CO–PO strength: 1 = low, 2 = medium, 3 = high. Hover a PO for its name. {borrowed ? <span className="text-warning">This mapping is borrowed from ATME College of Engineering’s published course file, not CMRIT’s own.</span> : 'From the VTU syllabus (indicative).'}</p>}
          </div>
          <p className="text-xs text-text-muted">Source: {c.source}</p>
        </div>
      )}
    </li>
  )
}

function SemesterSteps({ skills, onOpen }) {
  const order = (k) => [k.state === 'changes' ? 0 : 1, k.prerequisites.every((p) => p.proven) ? 0 : 1, k.syllabus.state === 'gap' ? 0 : 1]
  const todo = skills.filter((k) => k.state === 'todo' || k.state === 'changes').sort((a, b) => order(a).join() < order(b).join() ? -1 : 1)
  const sent = skills.filter((k) => k.state === 'sent')
  if (!skills.length) return <p className="text-sm text-text-secondary">No skills for this role fall in this semester.</p>
  if (!todo.length) return <p className="text-sm text-success">Everything here is proven{sent.length ? ' or with your mentor' : ''}. ✓</p>
  return (
    <ol className="space-y-3">
      {todo.map((k, i) => (
        <li key={k.id} className="rounded-xl border border-border-subtle bg-surface-1/90 p-3.5">
          <div className="flex items-start gap-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-cyan/15 font-display text-sm font-semibold text-accent-cyan" aria-hidden="true">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-text-primary">{k.name}</p>
              <p className="mt-1 text-sm text-text-secondary">{k.why}</p>
              {k.state !== 'changes' && <p className="mt-2 text-sm"><span className="text-text-muted">Learn: </span>{k.topics.slice(0, 4).join(', ')}</p>}
              {k.state !== 'changes' && <p className="mt-1 text-sm"><span className="text-text-muted">Then: </span>{k.practice}</p>}
              <button onClick={() => onOpen(k.id)} className="mt-2 text-sm font-medium text-accent-cyan hover:underline">{k.state === 'changes' ? 'See feedback and resend →' : 'Open skill →'}</button>
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}

export default function SemesterPage() {
  const { n } = useParams()
  const [sp, setSp] = useSearchParams()
  const role = sp.get('role') || ''
  const skill = sp.get('skill')
  const sem = Number(n)
  const q = useApi(`/api/student/semester/${n}${qs({ role })}`)
  const rm = useApi(`/api/student/roadmap${qs({ role })}`)
  const [openCourses, setOpenCourses] = useState({})
  const { hash } = useLocation()
  useEffect(() => {   // arriving from a skill panel's "courses and CO–PO" link
    if (hash === '#courses' && q.data && rm.data) setTimeout(() => document.getElementById('courses')?.scrollIntoView({ block: 'start' }), 50)
  }, [hash, q.data, rm.data])
  const setSkill = (id) => { const x = new URLSearchParams(sp); if (id) x.set('skill', id); else x.delete('skill'); setSp(x, { replace: !id }) }
  const toCourses = () => { setSkill(null); setTimeout(() => document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60) }
  return (
    <Async q={rm} rows={5}>
      {(r) => {
        if (r.needs_roles) return <p className="text-sm text-text-secondary">Choose your roles on the <Link to="/student/profile" className="text-accent-cyan hover:underline">profile page</Link> first.</p>
        const ms = r.map.semesters[sem - 1]
        if (!ms) return <p className="text-sm text-text-secondary">There is no such semester. The roadmap runs from Semester 1 to Semester 7.</p>
        const proven = ms.counts.proven
        const semMap = { ...r.map, semesters: [ms] }
        const roleQs = qs({ role: r.role.id })
        return (
          <div className="fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link to={`/student${roleQs}`} className="text-sm text-accent-cyan hover:underline">← Back to the timeline</Link>
              <nav aria-label="Other semesters" className="flex items-center gap-1">
                {sem > 1 && <Link to={`/student/semester/${sem - 1}${roleQs}`} className="rounded-lg border border-border-subtle px-3 py-1.5 text-sm text-text-secondary hover:text-text-primary">‹ Sem {sem - 1}</Link>}
                {[1, 2, 3, 4, 5, 6, 7].map((x) => (
                  <Link key={x} to={`/student/semester/${x}${roleQs}`} aria-current={x === sem ? 'page' : undefined} aria-label={`Semester ${x}`}
                    className={cx('hidden h-8 w-8 place-items-center rounded-md border text-sm sm:grid', x === sem ? 'border-accent-cyan bg-accent-cyan/15 text-text-primary' : 'border-border-subtle text-text-secondary hover:text-text-primary')}>{x}</Link>
                ))}
                {sem < 7 && <Link to={`/student/semester/${sem + 1}${roleQs}`} className="rounded-lg border border-border-subtle px-3 py-1.5 text-sm text-text-secondary hover:text-text-primary">Sem {sem + 1} ›</Link>}
              </nav>
            </div>
            <header className="mb-5 mt-4">
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-accent-cyan">{r.programme} · VTU {r.scheme} scheme · {sem === 7 ? 'Specialisation' : `Year ${ms.year}`} · {{ past: 'Done', current: 'You are here', upcoming: 'Upcoming' }[ms.when]}</p>
              <h1 className="mt-1 font-display text-3xl font-semibold">Semester {sem} roadmap</h1>
              <p className="mt-1 max-w-3xl text-text-secondary">The {r.role.name} skills to build this semester, what your syllabus teaches for each, and below, every course with its outcomes, Bloom’s levels and CO–PO mapping.</p>
            </header>
            {r.roles.length > 1 && <div className="mb-4"><RoleSwitcher roles={r.roles} value={r.role.id} onChange={(id) => setSp({ role: id })} /></div>}
            <div className="mb-5 rounded-2xl border border-border-subtle bg-surface-1/80 p-4">
              <ProgressBar p={{ total: ms.skills.length, proven, sent: ms.counts.sent, changes: ms.counts.changes, todo: ms.counts.todo, not_taught: ms.not_taught, behind: [] }} />
              {ms.when === 'past' && ms.skills.some((k) => k.state !== 'proven') && <p className="mt-2 text-sm text-warning">This semester is over and {ms.skills.filter((k) => k.state !== 'proven').length} of its skills still need proof. Catch up on them alongside this semester’s.</p>}
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
              <div className="min-w-0 self-start rounded-2xl border border-border-subtle bg-surface-1/40 p-3 sm:p-5">
                <SkillMap map={semMap} onOpen={setSkill} linkSyllabus={false} />
                <button onClick={toCourses} className="mt-6 flex w-full items-center justify-between gap-3 rounded-xl border border-accent-cyan/50 bg-accent-cyan/10 px-4 py-3 text-left hover:bg-accent-cyan/15">
                  <span><span className="block font-semibold text-text-primary">Semester {sem} courses: outcomes, Bloom’s levels and CO–PO</span><span className="text-sm text-text-secondary">See what each course is meant to teach you</span></span>
                  <span aria-hidden="true" className="text-xl text-accent-cyan">↓</span>
                </button>
              </div>
              <aside>
                <div className="space-y-4 lg:sticky lg:top-20">
                  <section className="rounded-2xl border border-accent-cyan/25 bg-[#0a1726]/90 p-4">
                    <h2 className="font-display text-lg font-semibold">What to do this semester</h2>
                    <p className="mb-3 mt-0.5 text-xs text-text-muted">Unproven skills first, starting with ones your syllabus won’t teach you.</p>
                    <SemesterSteps skills={ms.skills} onOpen={setSkill} />
                  </section>
                  <section className="rounded-2xl border border-border-subtle bg-surface-1/80 p-4"><Legend /></section>
                </div>
              </aside>
            </div>

            <section id="courses" className="mt-10 scroll-mt-20 rounded-3xl border-2 border-accent-cyan/40 bg-[#081523]/90 p-4 shadow-[0_0_40px_rgba(86,217,245,0.08)] sm:p-6">
              <Async q={q} rows={4}>
                {(d) => {
                  const all = d.courses.length > 0 && d.courses.every((c) => openCourses[c.id])
                  const copo = d.courses.filter((c) => c.outcomes.some((o) => o.copo_vtu || o.copo_borrowed)).length
                  const skillsFor = (c) => r.map.semesters.flatMap((x) => x.skills)
                    .filter((k) => k.syllabus.courses.some((x) => x.code === c.code || x.code.split(' / ')[0] === c.code.split(' / ')[0]))
                  return (
                    <>
                      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent-cyan">Your syllabus</p>
                          <h2 className="mt-1 font-display text-2xl font-semibold">Semester {sem} courses, outcomes and CO–PO mapping</h2>
                          <p className="mt-1 max-w-3xl text-sm text-text-secondary">Every VTU course this semester, what it says you’ll be able to do (course outcomes), how demanding each outcome is (Bloom’s level), and how it maps to the programme outcomes (CO–PO).</p>
                        </div>
                        {d.courses.length > 0 && (
                          <div className="flex flex-wrap items-center gap-3 text-sm text-text-secondary">
                            <span><span className="font-semibold text-text-primary">{d.courses.length}</span> courses · <span className="font-semibold text-text-primary">{d.courses.reduce((a, c) => a + c.outcomes.length, 0)}</span> outcomes · <span className="font-semibold text-text-primary">{copo}</span> with CO–PO</span>
                            <button onClick={() => setOpenCourses(Object.fromEntries(d.courses.map((c) => [c.id, !all])))} className="rounded-lg border border-border-subtle px-3 py-1.5 hover:text-text-primary">{all ? 'Collapse all' : 'Expand all'}</button>
                          </div>
                        )}
                      </div>
                      {!d.curriculum_published ? (
                        <p className="rounded-lg border border-border-subtle bg-surface-1 p-4 text-sm text-text-secondary">VTU hasn’t published the {d.scheme} scheme syllabus for this semester yet, so there are no courses to show.</p>
                      ) : d.courses.length ? (
                        <ul className="space-y-3">
                          {d.courses.map((c) => {
                            // open the first course that has a CO–PO mapping (or the first course) by default
                            const dflt = c.id === (d.courses.find((x) => x.outcomes.some((o) => o.copo_vtu || o.copo_borrowed)) || d.courses[0]).id
                            return <CourseCard key={c.id} c={c} skills={skillsFor(c)} open={openCourses[c.id] ?? dflt} onToggle={() => setOpenCourses((o) => ({ ...o, [c.id]: !(o[c.id] ?? dflt) }))} />
                          })}
                        </ul>
                      ) : <p className="text-sm text-text-muted">No courses recorded for this semester.</p>}
                    </>
                  )
                }}
              </Async>
            </section>

            <Drawer open={!!skill} onClose={() => setSkill(null)} subtitle={`${r.role.name} skill`} title={r.map.semesters.flatMap((x) => x.skills).find((k) => k.id === skill)?.name || 'Skill'}>
              {skill && <SkillDetail rid={skill} onChanged={rm.reload} onShowCourses={(k) => { if (k.semester !== sem) return false; toCourses(); return true }} />}
            </Drawer>
          </div>
        )
      }}
    </Async>
  )
}
