import { useEffect, useRef, useState } from 'react'
import { TableCellsIcon, UserIcon, InformationCircleIcon, ArrowPathIcon } from '@heroicons/react/20/solid'

const STATUS = {
  covered: { label: 'Covered', cls: 'bg-emerald-100 text-emerald-900 border-emerald-400' },
  under: { label: 'Under-levelled', cls: 'bg-amber-100 text-amber-900 border-amber-500' },
  upcoming: { label: 'Upcoming', cls: 'bg-sky-100 text-sky-900 border-sky-400' },
  late: { label: 'Taught late', cls: 'bg-orange-200 text-orange-950 border-orange-600' },
  missing: { label: 'Not covered', cls: 'bg-stone-800 text-white border-stone-900' },
}
const BLOOM = { 1: 'Remember', 2: 'Understand', 3: 'Apply', 4: 'Analyse', 5: 'Evaluate', 6: 'Create' }
const API_DOWN = 'Could not reach the FastAPI service. Start it with: uvicorn app.main:app --port 8000'

async function post(path, text, changes) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, ...changes }) })
  if (!r.ok) throw new Error(`${path} returned ${r.status}`)
  return r.json()
}

function cellStatus(map, req, cp, rec) {
  if (map.sem <= cp) return map.level >= req ? 'covered' : 'under'
  return map.sem < rec ? 'upcoming' : 'late'
}

function Status({ k }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold ${STATUS[k].cls}`}>{STATUS[k].label}</span>
  )
}

function Skel({ className = '' }) {
  return <div className={`rounded-lg bg-amber-200/60 motion-safe:animate-pulse ${className}`} />
}

export default function App() {
  const [view, setView] = useState('faculty')
  const [jds, setJds] = useState([])
  const [curriculum, setCurriculum] = useState(null)
  const [text, setText] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [student, setStudent] = useState(null)
  const [picked, setPicked] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [changes, setChanges] = useState({ moves: {}, rejected: [] })
  const [baseline, setBaseline] = useState(null)
  const lastRun = useRef('')

  async function run(t, ch = changes) {
    lastRun.current = t
    setBusy(true); setError('')
    try {
      const hasChanges = Object.keys(ch.moves).length || ch.rejected.length
      const [a, s, base] = await Promise.all([post('/api/analyse', t, ch), post('/api/student', t, ch),
        hasChanges ? post('/api/analyse', t, { moves: {}, rejected: [] }) : null])
      setBaseline((base ?? a).summary)
      setAnalysis(a); setStudent(s)
      setPicked(p => (a.required.some(r => r.skill === p) ? p : a.required[0]?.skill ?? null))
    } catch (e) {
      setError(API_DOWN)
    } finally { setBusy(false) }
  }

  useEffect(() => {
    Promise.all([fetch('/api/sample-jds').then(r => r.json()), fetch('/api/curriculum').then(r => r.json())])
      .then(([j, c]) => { setJds(j); setCurriculum(c); setText(j[0].text); run(j[0].text) })
      .catch(() => setError(API_DOWN))
  }, [])

  useEffect(() => {
    if (!text || text === lastRun.current) return
    const id = setTimeout(() => run(text), 700)
    return () => clearTimeout(id)
  }, [text])

  function applyChanges(next) { setChanges(next); run(text, next) }
  const resetChanges = () => applyChanges({ moves: {}, rejected: [] })

  const tabs = [['faculty', 'Curriculum gap map', TableCellsIcon], ['student', 'Student progress', UserIcon]]

  return (
    <div className="flex min-h-screen flex-col font-sans">
      <header>
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div>
            <div className="text-2xl font-bold tracking-tight">CMR Institute of Technology</div>
            <div className="text-[13px] text-muted">Academics · Curriculum Gap Analysis</div>
          </div>
          <div className="text-right text-[13px] text-muted">
            <div>B.E. Computer Science and Engineering</div>
            <div>Checkpoint: end of Semester 3</div>
          </div>
        </div>
        <nav className="mx-auto max-w-[1440px] px-6" aria-label="Views"><div className="glass inline-flex gap-1 p-1">
          {tabs.map(([k, label, Icon]) => (
            <button key={k} onClick={() => setView(k)} aria-current={view === k ? 'page' : undefined}
              className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-amber-700 ${view === k ? 'bg-amber-700 text-white' : 'text-stone-700 hover:bg-white/60'}`}>
              <Icon className="h-4 w-4" aria-hidden="true" />{label}
            </button>
          ))}
        </div></nav>
      </header>

      <div className="mx-auto mt-4 w-full max-w-[1440px] px-6">
        <div className="flex items-center gap-2 rounded-xl border border-amber-600/50 bg-amber-100/70 px-4 py-2 text-[13px] text-amber-950">
          <InformationCircleIcon className="h-4 w-4 flex-none text-amber-700" aria-hidden="true" />
          <span><span className="font-semibold">Simulated Institutional Roster · Demo Data.</span> The syllabus, job descriptions and student record on this page are samples prepared for the CodeRush 2.0 prototype.</span>
        </div>
      </div>

      {error && (
        <p role="alert" className="mx-auto mt-4 w-full max-w-[1440px] px-6">
          <span className="block rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-900">{error}</span>
        </p>
      )}

      <main className="mx-auto grid w-full max-w-[1440px] flex-1 gap-5 px-6 py-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <JDPanel jds={jds} text={text} setText={setText} run={run} busy={busy} analysis={analysis} picked={picked} setPicked={setPicked} setBaseline={setBaseline} />
        {view === 'faculty'
          ? <GapMap curriculum={curriculum} analysis={analysis} picked={picked} setPicked={setPicked} busy={busy}
              changes={changes} applyChanges={applyChanges} resetChanges={resetChanges} baseline={baseline} />
          : <StudentView student={student} busy={busy} changes={changes} resetChanges={resetChanges} />}
      </main>

      <Footer />
    </div>
  )
}

function JDPanel({ jds, text, setText, run, busy, analysis, picked, setPicked, setBaseline }) {
  return (
    <section className="flex flex-col gap-5">
      <div className="glass p-4">
        <h2 className="text-base font-semibold">Job description</h2>
        <label className="mt-3 block text-[13px] text-muted" htmlFor="sample">Load a sample</label>
        <select id="sample" className="mt-1 w-full rounded-lg border border-amber-700/30 bg-white/80 px-2.5 py-2 text-sm focus-visible:outline-2 focus-visible:outline-amber-600"
          key={jds.length} defaultValue={jds[0]?.id ?? ""} onChange={e => { const j = jds.find(x => x.id === e.target.value); if (j) { setText(j.text); run(j.text) } }}>
          <option value="" disabled>Choose a sample job description</option>
          {jds.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}
        </select>
        <label className="mt-3 block text-[13px] text-muted" htmlFor="jd">Or paste one</label>
        <textarea id="jd" value={text} onChange={e => setText(e.target.value)} rows={9}
          className="mt-1 w-full rounded-xl border border-amber-700/30 bg-white/80 p-3 text-[15px] leading-relaxed focus-visible:outline-2 focus-visible:outline-amber-600" />
        <button onClick={() => run(text)} disabled={busy}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-700 py-3 font-semibold text-white shadow hover:bg-amber-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 disabled:opacity-60">
          {busy && <ArrowPathIcon className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
          {busy ? 'Analysing' : 'Run gap analysis'}
        </button>
        <p className="mt-2 text-[12px] text-muted">Sample job descriptions were written for this demo. Edit the text and the analysis reruns as you type.</p>
      </div>

      <div className="glass">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-base font-semibold">Skills in this job description</h2>
          <p className="text-[12px] text-muted">{analysis ? analysis.extraction : 'Skill dictionary with action-verb rules'}. Level read from the job's wording.</p>
        </div>
        {!analysis ? (
          <div className="space-y-3 p-4">{Array.from({ length: 7 }, (_, i) => <Skel key={i} className="h-5" />)}</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[12px] text-muted">
                <th className="px-4 py-2 font-medium">Skill</th><th className="py-2 font-medium">Level</th><th className="px-4 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {analysis.required.map(r => (
                <tr key={r.skill} onClick={() => setPicked(r.skill)}
                  className={`cursor-pointer border-t border-line ${picked === r.skill ? 'bg-amber-50' : 'hover:bg-white/60'}`}>
                  <td className="px-4 py-2">
                    <button className="text-left font-medium focus-visible:outline-2 focus-visible:outline-amber-700" onClick={() => setPicked(r.skill)}>{r.name}</button>
                  </td>
                  <td className="py-2 text-muted">{r.level_name}</td>
                  <td className="px-4 py-2"><Status k={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}

function GapMap({ curriculum: baseCurriculum, analysis, picked, setPicked, busy, changes, applyChanges, resetChanges, baseline }) {
  if (!baseCurriculum || !analysis) {
    return (
      <section className="glass p-4" aria-busy="true">
        <Skel className="h-5 w-56" />
        <div className="mt-4 grid grid-cols-8 gap-2">{Array.from({ length: 64 }, (_, i) => <Skel key={i} className="h-7" />)}</div>
      </section>
    )
  }
  const curriculum = analysis.curriculum ?? baseCurriculum
  const cp = analysis.checkpoint_semester, rec = analysis.recruitment_semester
  const req = analysis.required
  const sel = req.find(r => r.skill === picked)
  const semOf = {}
  curriculum.semesters.forEach(s => s.courses.forEach(c => { semOf[c.code] = { sem: s.sem, course: c } }))
  const allMaps = sel ? curriculum.semesters.flatMap(s => s.courses.flatMap(c => c.cos.flatMap(co => co.skills
    .filter(x => x.skill === sel.skill)
    .map(x => ({ sem: s.sem, course: c, co, level: x.level, key: `${c.code}:${co.id}:${sel.skill}` }))))) : []
  const moveCourse = (code, sem) => {
    const orig = semOf[code].course.original_sem ?? semOf[code].sem
    const moves = { ...changes.moves }
    if (Number(sem) === orig) delete moves[code]; else moves[code] = Number(sem)
    applyChanges({ ...changes, moves })
  }
  const toggleMap = key => applyChanges({ ...changes, rejected: changes.rejected.includes(key) ? changes.rejected.filter(k => k !== key) : [...changes.rejected, key] })
  const nChanges = Object.keys(changes.moves).length + changes.rejected.length
  return (
    <section className={`flex min-w-0 flex-col gap-5 transition-opacity ${busy ? 'opacity-70' : ''}`} aria-busy={busy}>
      {nChanges > 0 && (
        <div className="glass flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="text-sm">
            <span className="font-semibold">Proposed curriculum changes ({nChanges}): </span>
            {[...Object.entries(changes.moves).map(([code, sem]) => `${code} ${semOf[code]?.course.name} moved from Semester ${semOf[code]?.course.original_sem} to ${sem}`),
              ...changes.rejected.map(k => `mapping ${k.split(':').slice(0, 2).join(' ')} rejected by faculty`)].join('; ')}
          </div>
          <button onClick={resetChanges} className="rounded-lg border border-amber-700/40 bg-white/70 px-3 py-1.5 text-sm font-medium hover:bg-white">Reset to current syllabus</button>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {Object.entries(STATUS).map(([k, s]) => (
          <div key={k} className={`rounded-xl border px-4 py-2 ${s.cls}`}>
            <span className="text-2xl font-bold tabular-nums">{analysis.summary[k]}</span> <span className="text-sm font-semibold">{s.label}</span>
            {nChanges > 0 && baseline && baseline[k] !== analysis.summary[k] && <span className="ml-1 text-xs">(was {baseline[k]})</span>}
          </div>
        ))}
      </div>

      <div className="glass min-w-0">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-base font-semibold">Semester 1 to 7 coverage</h2>
          <p className="text-[12px] text-muted">{curriculum.label} Highlighted rows are Semester {cp}, the checkpoint. Recruitment starts in Semester {rec}. Select a skill column for its evidence.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="text-left text-[12px] text-muted">
                <th className="sticky left-0 z-10 w-12 bg-surface px-3 py-2 font-medium">Sem</th>
                <th className="sticky left-12 z-10 min-w-56 border-r border-line bg-surface px-3 py-2 font-medium">Course</th>
                {req.map(r => (
                  <th key={r.skill} className={`min-w-28 border-l border-line px-2 py-2 align-bottom font-medium ${picked === r.skill ? 'bg-amber-200' : ''}`}>
                    <button onClick={() => setPicked(r.skill)} className="text-left focus-visible:outline-2 focus-visible:outline-amber-700">
                      <span className="block text-ink">{r.name}</span>
                      <span className="block">needs {r.level_name}</span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {curriculum.semesters.flatMap(sem => [
                sem.sem === rec && (
                  <tr key={`rec-${sem.sem}`}>
                    <td colSpan={req.length + 2} className="border-t-2 border-dashed border-orange-600 px-3 py-1 text-[12px] font-semibold text-orange-800">Recruitment starts in Semester {rec}</td>
                  </tr>
                ),
                ...sem.courses.map((c, i) => {
                  const rowBg = sem.sem === cp ? 'bg-[#F5E3B8]' : 'bg-surface'
                  return (
                    <tr key={c.code} className={`border-t border-line ${rowBg}`}>
                      <td className={`sticky left-0 z-10 px-3 py-1.5 tabular-nums text-muted ${rowBg}`}>{i === 0 ? sem.sem : ''}</td>
                      <td className={`sticky left-12 z-10 border-r border-line px-3 py-1.5 ${rowBg}`}>
                        <span className="font-medium">{c.code}</span> <span className="text-muted">{c.name}</span>
                        {c.original_sem && <span className="mt-0.5 block w-fit rounded bg-amber-700 px-1.5 py-0.5 text-[11px] font-semibold text-white">Moved from Semester {c.original_sem}</span>}
                      </td>
                      {req.map(r => {
                        const all = c.cos.flatMap(co => co.skills.filter(s => s.skill === r.skill).map(s => ({ ...s, co: co.id })))
                        const hits = all.filter(h => !changes.rejected.includes(`${c.code}:${h.co}:${r.skill}`))
                        if (!all.length) return <td key={r.skill} className="border-l border-line" />
                        if (!hits.length) return <td key={r.skill} className="border-l border-line px-2 py-1.5 text-[12px] text-muted line-through">{all[0].co} rejected</td>
                        const best = hits.reduce((a, b) => (b.level > a.level ? b : a))
                        const st = cellStatus({ sem: sem.sem, level: best.level }, r.level, cp, rec)
                        return <td key={r.skill} className={`border-l border-line px-2 py-1.5 font-semibold ${STATUS[st].cls}`}>{best.co} · {BLOOM[best.level]}</td>
                      })}
                    </tr>
                  )
                }),
              ])}
              <tr className="border-t-2 border-amber-700/40">
                <td colSpan={2} className="sticky left-0 z-10 border-r border-line bg-surface px-3 py-2 text-[12px] font-medium text-muted">Status at checkpoint</td>
                {req.map(r => <td key={r.skill} className="border-l border-line px-2 py-2"><Status k={r.status} /></td>)}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {sel && (
        <div className="gold p-5">
          <h2 className="text-lg font-semibold">Evidence for {sel.name}</h2>
          <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[180px_minmax(0,1fr)]">
            <dt className="font-semibold">Job description line</dt><dd>“{sel.evidence}”</dd>
            <dt className="text-muted">Level asked for</dt><dd>{sel.level_name}</dd>
            <dt className="text-muted">Status</dt><dd><Status k={sel.status} /></dd>
            <dt className="text-muted">Rule result</dt><dd>{sel.reason}</dd>
            <dt className="text-muted">Mapped course outcomes</dt>
            <dd>
              {allMaps.length ? (
                <ul className="space-y-2">
                  {allMaps.map(m => {
                    const rejected = changes.rejected.includes(m.key)
                    return (
                      <li key={m.key} className={`rounded-lg border border-amber-800/20 bg-white/50 p-2.5 ${rejected ? 'opacity-60' : ''}`}>
                        <div className={rejected ? 'line-through' : ''}>{m.course.name} {m.co.id}: “{m.co.text}” ({BLOOM[m.level]})</div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px]">
                          <label className="inline-flex items-center gap-1.5">
                            <input type="checkbox" checked={!rejected} onChange={() => toggleMap(m.key)} className="h-4 w-4 accent-amber-700" />
                            Faculty approved
                          </label>
                          <label className="inline-flex items-center gap-1.5">
                            Taught in
                            <select value={m.sem} onChange={e => moveCourse(m.course.code, e.target.value)}
                              className="rounded border border-amber-700/30 bg-white/80 px-1.5 py-0.5">
                              {[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>Semester {n}</option>)}
                            </select>
                          </label>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ) : 'No course outcome maps to this skill.'}
              <p className="mt-2 text-[12px]">Try it: move a course to an earlier semester, or untick a mapping, and the map, counts and student next steps update.</p>
            </dd>
          </dl>
        </div>
      )}
    </section>
  )
}

function StudentView({ student, busy, changes, resetChanges }) {
  if (!student) {
    return (
      <section className="flex flex-col gap-5" aria-busy="true">
        <div className="glass p-4"><Skel className="h-6 w-40" /><Skel className="mt-3 h-4 w-72" /></div>
        <div className="glass space-y-3 p-4">{Array.from({ length: 8 }, (_, i) => <Skel key={i} className="h-5" />)}</div>
      </section>
    )
  }
  const nChanges = Object.keys(changes.moves).length + changes.rejected.length
  return (
    <section className={`flex min-w-0 flex-col gap-5 transition-opacity ${busy ? 'opacity-70' : ''}`} aria-busy={busy}>
      {nChanges > 0 && (
        <div className="glass flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
          <span>Next steps reflect {nChanges} proposed curriculum change{nChanges > 1 ? 's' : ''} from the gap map.</span>
          <button onClick={resetChanges} className="rounded-lg border border-amber-700/40 bg-white/70 px-3 py-1.5 font-medium hover:bg-white">Reset to current syllabus</button>
        </div>
      )}
      <div className="glass flex flex-wrap items-start justify-between gap-4 p-4">
        <div>
          <h2 className="text-2xl font-bold">{student.student.name}</h2>
          <p className="text-[13px] text-muted">{student.student.label} Completed Semester {student.student.semester_completed}.</p>
        </div>
        <dl className="flex gap-3 text-sm">
          <div className="gold px-5 py-3 text-center">
            <dt className="text-[12px] text-muted">Semester 3 checkpoint</dt>
            <dd className="text-2xl font-bold">{student.checkpoint}</dd>
            <dd className="text-[12px] text-muted">{student.due_met} of {student.due} skills taught so far</dd>
          </div>
          <div className="glass px-5 py-3 text-center">
            <dt className="text-[12px] text-muted">Role readiness</dt>
            <dd className="text-2xl font-bold">{student.band}</dd>
            <dd className="text-[12px] text-muted">{student.verified} of {student.total} skills course-verified</dd>
          </div>
        </dl>
      </div>
      <div className="glass overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[12px] text-muted">
              <th className="px-4 py-2 font-medium">Skill</th><th className="px-3 py-2 font-medium">Needs</th><th className="px-3 py-2 font-medium">Course evidence</th>
              <th className="px-3 py-2 font-medium">Self-reported, not counted</th><th className="px-4 py-2 font-medium">Next step</th>
            </tr>
          </thead>
          <tbody>
            {student.rows.map(r => (
              <tr key={r.skill} className="border-t border-line align-top">
                <td className="px-4 py-2 font-medium">{r.name}</td>
                <td className="px-3 py-2">{r.level_name}</td>
                <td className="px-3 py-2">{r.evidence.length ? r.evidence.join(', ') : <span className="text-muted">None yet</span>}</td>
                <td className="px-3 py-2 text-muted">{r.self_reported ?? 'None'}</td>
                <td className="px-4 py-2">{r.verified ? <span className="font-medium text-emerald-800">Met</span> : r.next_step}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[12px] text-muted">{student.rules}</p>
    </section>
  )
}

function Footer() {
  const [open, setOpen] = useState(null)
  const notes = {
    privacy: 'This prototype collects no personal data. The student shown is simulated. Job descriptions you paste are sent only to the local FastAPI service for analysis and are not stored.',
    terms: 'Prototype built for CodeRush 2.0. Sample data only. Results are not for admissions, placement or academic decisions.',
  }
  return (
    <footer className="border-t border-amber-700/20">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-6 py-4 text-[13px] text-muted">
        <div>
          <div className="font-medium text-ink">CMR Institute of Technology, Bengaluru</div>
          <div>Department of Computer Science and Engineering · CurriculumLens prototype, Team 3MUSKETEERS</div>
        </div>
        <div className="flex gap-4">
          <button className="underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-amber-700" onClick={() => setOpen(open === 'privacy' ? null : 'privacy')} aria-expanded={open === 'privacy'}>Privacy Policy</button>
          <button className="underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-amber-700" onClick={() => setOpen(open === 'terms' ? null : 'terms')} aria-expanded={open === 'terms'}>Terms of Service</button>
        </div>
      </div>
      {open && <p className="mx-auto max-w-[1440px] px-6 pb-4 text-[13px] text-ink">{notes[open]}</p>}
    </footer>
  )
}
