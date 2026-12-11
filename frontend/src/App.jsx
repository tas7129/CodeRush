import { useEffect, useState } from 'react'
import { TableCellsIcon, UserIcon, InformationCircleIcon, ArrowPathIcon } from '@heroicons/react/20/solid'

const STATUS = {
  covered: { label: 'Covered', swatch: 'bg-emerald-600', cell: 'bg-emerald-50 text-emerald-900' },
  under: { label: 'Under-levelled', swatch: 'bg-amber-500', cell: 'bg-amber-50 text-amber-900' },
  upcoming: { label: 'Upcoming', swatch: 'bg-sky-600', cell: 'bg-sky-50 text-sky-900' },
  late: { label: 'Taught late', swatch: 'bg-orange-600', cell: 'bg-orange-50 text-orange-900' },
  missing: { label: 'Not covered', swatch: 'bg-slate-700', cell: 'bg-slate-200 text-slate-900' },
}
const BLOOM = { 1: 'Remember', 2: 'Understand', 3: 'Apply', 4: 'Analyse', 5: 'Evaluate', 6: 'Create' }
const API_DOWN = 'Could not reach the FastAPI service. Start it with: uvicorn app.main:app --port 8000'

async function post(path, text) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
  if (!r.ok) throw new Error(`${path} returned ${r.status}`)
  return r.json()
}

function cellStatus(map, req, cp, rec) {
  if (map.sem <= cp) return map.level >= req ? 'covered' : 'under'
  return map.sem < rec ? 'upcoming' : 'late'
}

function Status({ k }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] text-ink">
      <span className={`h-2.5 w-2.5 rounded-sm ${STATUS[k].swatch}`} aria-hidden="true" />
      {STATUS[k].label}
    </span>
  )
}

function Skel({ className = '' }) {
  return <div className={`rounded bg-slate-200 motion-safe:animate-pulse ${className}`} />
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

  async function run(t) {
    setBusy(true); setError('')
    try {
      const [a, s] = await Promise.all([post('/api/analyse', t), post('/api/student', t)])
      setAnalysis(a); setStudent(s); setPicked(a.required[0]?.skill ?? null)
    } catch (e) {
      setError(API_DOWN)
    } finally { setBusy(false) }
  }

  useEffect(() => {
    Promise.all([fetch('/api/sample-jds').then(r => r.json()), fetch('/api/curriculum').then(r => r.json())])
      .then(([j, c]) => { setJds(j); setCurriculum(c); setText(j[0].text); run(j[0].text) })
      .catch(() => setError(API_DOWN))
  }, [])

  const tabs = [['faculty', 'Curriculum gap map', TableCellsIcon], ['student', 'Student progress', UserIcon]]

  return (
    <div className="flex min-h-screen flex-col font-sans">
      <header className="bg-brand text-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div>
            <div className="text-[15px] font-semibold">CMR Institute of Technology</div>
            <div className="text-[13px] text-slate-300">Academics · Curriculum Gap Analysis</div>
          </div>
          <div className="text-right text-[13px] text-slate-300">
            <div>B.E. Computer Science and Engineering</div>
            <div>Checkpoint: end of Semester 3</div>
          </div>
        </div>
        <nav className="mx-auto flex max-w-[1440px] gap-1 px-4" aria-label="Views">
          {tabs.map(([k, label, Icon]) => (
            <button key={k} onClick={() => setView(k)} aria-current={view === k ? 'page' : undefined}
              className={`flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-white ${view === k ? 'border-white text-white' : 'border-transparent text-slate-300 hover:text-white'}`}>
              <Icon className="h-4 w-4" aria-hidden="true" />{label}
            </button>
          ))}
        </nav>
      </header>

      <div className="border-b border-amber-300 bg-amber-50">
        <div className="mx-auto flex max-w-[1440px] items-center gap-2 px-6 py-2 text-[13px] text-amber-950">
          <InformationCircleIcon className="h-4 w-4 flex-none text-amber-700" aria-hidden="true" />
          <span><span className="font-semibold">Simulated Institutional Roster · Demo Data.</span> The syllabus, job descriptions and student record on this page are samples prepared for the CodeRush 2.0 prototype.</span>
        </div>
      </div>

      {error && (
        <p role="alert" className="mx-auto mt-4 w-full max-w-[1440px] px-6">
          <span className="block rounded border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-900">{error}</span>
        </p>
      )}

      <main className="mx-auto grid w-full max-w-[1440px] flex-1 gap-5 px-6 py-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <JDPanel jds={jds} text={text} setText={setText} run={run} busy={busy} analysis={analysis} picked={picked} setPicked={setPicked} />
        {view === 'faculty'
          ? <GapMap curriculum={curriculum} analysis={analysis} picked={picked} setPicked={setPicked} busy={busy} />
          : <StudentView student={student} busy={busy} />}
      </main>

      <Footer />
    </div>
  )
}

function JDPanel({ jds, text, setText, run, busy, analysis, picked, setPicked }) {
  return (
    <section className="flex flex-col gap-5">
      <div className="panel p-4">
        <h2 className="text-base font-semibold">Job description</h2>
        <label className="mt-3 block text-[13px] text-muted" htmlFor="sample">Load a sample</label>
        <select id="sample" className="mt-1 w-full rounded border border-line bg-white px-2.5 py-2 text-sm focus-visible:outline-2 focus-visible:outline-brand"
          key={jds.length} defaultValue={jds[0]?.id ?? ""} onChange={e => { const j = jds.find(x => x.id === e.target.value); if (j) { setText(j.text); run(j.text) } }}>
          <option value="" disabled>Choose a sample job description</option>
          {jds.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}
        </select>
        <label className="mt-3 block text-[13px] text-muted" htmlFor="jd">Or paste one</label>
        <textarea id="jd" value={text} onChange={e => setText(e.target.value)} rows={9}
          className="mt-1 w-full rounded border border-line bg-white p-2.5 text-[14px] leading-relaxed focus-visible:outline-2 focus-visible:outline-brand" />
        <button onClick={() => run(text)} disabled={busy}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded bg-brand py-2.5 text-sm font-medium text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60">
          {busy && <ArrowPathIcon className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
          {busy ? 'Analysing' : 'Run gap analysis'}
        </button>
        <p className="mt-2 text-[12px] text-muted">Sample job descriptions were written for this demo.</p>
      </div>

      <div className="panel">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-base font-semibold">Skills in this job description</h2>
          <p className="text-[12px] text-muted">{analysis ? analysis.extraction : 'Skill dictionary with action-verb rules'}. Level read from the job's wording.</p>
        </div>
        {!analysis || busy ? (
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
                  className={`cursor-pointer border-t border-line ${picked === r.skill ? 'bg-slate-100' : 'hover:bg-slate-50'}`}>
                  <td className="px-4 py-2">
                    <button className="text-left font-medium focus-visible:outline-2 focus-visible:outline-brand" onClick={() => setPicked(r.skill)}>{r.name}</button>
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

function GapMap({ curriculum, analysis, picked, setPicked, busy }) {
  if (!curriculum || !analysis || busy) {
    return (
      <section className="panel p-4" aria-busy="true">
        <Skel className="h-5 w-56" />
        <div className="mt-4 grid grid-cols-8 gap-2">{Array.from({ length: 64 }, (_, i) => <Skel key={i} className="h-7" />)}</div>
      </section>
    )
  }
  const cp = analysis.checkpoint_semester, rec = analysis.recruitment_semester
  const req = analysis.required
  const sel = req.find(r => r.skill === picked)
  return (
    <section className="flex min-w-0 flex-col gap-5">
      <div className="panel flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        {Object.keys(STATUS).map(k => (
          <span key={k} className="inline-flex items-baseline gap-2">
            <span className="text-lg font-semibold tabular-nums">{analysis.summary[k]}</span><Status k={k} />
          </span>
        ))}
      </div>

      <div className="panel min-w-0">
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
                  <th key={r.skill} className={`min-w-28 border-l border-line px-2 py-2 align-bottom font-medium ${picked === r.skill ? 'bg-slate-100' : ''}`}>
                    <button onClick={() => setPicked(r.skill)} className="text-left focus-visible:outline-2 focus-visible:outline-brand">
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
                    <td colSpan={req.length + 2} className="border-t-2 border-orange-600 bg-orange-50 px-3 py-1 text-[12px] font-medium text-orange-900">Recruitment starts in Semester {rec}</td>
                  </tr>
                ),
                ...sem.courses.map((c, i) => {
                  const rowBg = sem.sem === cp ? 'bg-slate-100' : 'bg-surface'
                  return (
                    <tr key={c.code} className={`border-t border-line ${rowBg}`}>
                      <td className={`sticky left-0 z-10 px-3 py-1.5 tabular-nums text-muted ${rowBg}`}>{i === 0 ? sem.sem : ''}</td>
                      <td className={`sticky left-12 z-10 border-r border-line px-3 py-1.5 ${rowBg}`}>
                        <span className="font-medium">{c.code}</span> <span className="text-muted">{c.name}</span>
                      </td>
                      {req.map(r => {
                        const hits = c.cos.flatMap(co => co.skills.filter(s => s.skill === r.skill).map(s => ({ ...s, co: co.id })))
                        if (!hits.length) return <td key={r.skill} className="border-l border-line" />
                        const best = hits.reduce((a, b) => (b.level > a.level ? b : a))
                        const st = cellStatus({ sem: sem.sem, level: best.level }, r.level, cp, rec)
                        return <td key={r.skill} className={`border-l border-line px-2 py-1.5 font-medium ${STATUS[st].cell}`}>{best.co} · {BLOOM[best.level]}</td>
                      })}
                    </tr>
                  )
                }),
              ])}
              <tr className="border-t-2 border-slate-400">
                <td colSpan={2} className="sticky left-0 z-10 border-r border-line bg-surface px-3 py-2 text-[12px] font-medium text-muted">Status at checkpoint</td>
                {req.map(r => <td key={r.skill} className="border-l border-line px-2 py-2"><Status k={r.status} /></td>)}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {sel && (
        <div className="panel p-4">
          <h2 className="text-base font-semibold">Evidence for {sel.name}</h2>
          <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[180px_minmax(0,1fr)]">
            <dt className="text-muted">Job description line</dt><dd>“{sel.evidence}”</dd>
            <dt className="text-muted">Level asked for</dt><dd>{sel.level_name}</dd>
            <dt className="text-muted">Status</dt><dd><Status k={sel.status} /></dd>
            <dt className="text-muted">Rule result</dt><dd>{sel.reason}</dd>
            <dt className="text-muted">Mapped course outcomes</dt>
            <dd>
              {sel.mappings.length ? (
                <ul className="space-y-1">
                  {sel.mappings.map(m => <li key={m.course + m.co}>Semester {m.sem}, {m.course_name} {m.co}: “{m.co_text}” ({BLOOM[m.level]})</li>)}
                </ul>
              ) : 'No course outcome maps to this skill.'}
            </dd>
          </dl>
        </div>
      )}
    </section>
  )
}

function StudentView({ student, busy }) {
  if (!student || busy) {
    return (
      <section className="flex flex-col gap-5" aria-busy="true">
        <div className="panel p-4"><Skel className="h-6 w-40" /><Skel className="mt-3 h-4 w-72" /></div>
        <div className="panel space-y-3 p-4">{Array.from({ length: 8 }, (_, i) => <Skel key={i} className="h-5" />)}</div>
      </section>
    )
  }
  return (
    <section className="flex min-w-0 flex-col gap-5">
      <div className="panel flex flex-wrap items-start justify-between gap-4 p-4">
        <div>
          <h2 className="text-lg font-semibold">{student.student.name}</h2>
          <p className="text-[13px] text-muted">{student.student.label} Completed Semester {student.student.semester_completed}.</p>
        </div>
        <dl className="grid grid-cols-2 divide-x divide-line rounded border border-line bg-white text-sm">
          <div className="px-4 py-2">
            <dt className="text-[12px] text-muted">Semester 3 checkpoint</dt>
            <dd className="text-base font-semibold">{student.checkpoint}</dd>
            <dd className="text-[12px] text-muted">{student.due_met} of {student.due} skills taught so far</dd>
          </div>
          <div className="px-4 py-2">
            <dt className="text-[12px] text-muted">Role readiness</dt>
            <dd className="text-base font-semibold">{student.band}</dd>
            <dd className="text-[12px] text-muted">{student.verified} of {student.total} skills course-verified</dd>
          </div>
        </dl>
      </div>
      <div className="panel overflow-x-auto">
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
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-6 py-4 text-[13px] text-muted">
        <div>
          <div className="font-medium text-ink">CMR Institute of Technology, Bengaluru</div>
          <div>Department of Computer Science and Engineering · CurriculumLens prototype, Team 3MUSKETEERS</div>
        </div>
        <div className="flex gap-4">
          <button className="underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand" onClick={() => setOpen(open === 'privacy' ? null : 'privacy')} aria-expanded={open === 'privacy'}>Privacy Policy</button>
          <button className="underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand" onClick={() => setOpen(open === 'terms' ? null : 'terms')} aria-expanded={open === 'terms'}>Terms of Service</button>
        </div>
      </div>
      {open && <p className="mx-auto max-w-[1440px] px-6 pb-4 text-[13px] text-ink">{notes[open]}</p>}
    </footer>
  )
}
