import { useEffect, useState } from 'react'

const STATUS = {
  covered: { label: 'Covered', cls: 'bg-emerald-100 text-emerald-900 border-emerald-400' },
  under: { label: 'Under-levelled', cls: 'bg-amber-100 text-amber-900 border-amber-500' },
  upcoming: { label: 'Upcoming', cls: 'bg-sky-100 text-sky-900 border-sky-400' },
  late: { label: 'Taught late', cls: 'bg-orange-200 text-orange-950 border-orange-600' },
  missing: { label: 'Not covered', cls: 'bg-stone-800 text-white border-stone-900' },
}
const BLOOM = { 1: 'Remember', 2: 'Understand', 3: 'Apply', 4: 'Analyse', 5: 'Evaluate', 6: 'Create' }

async function post(path, text) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
  if (!r.ok) throw new Error(`${path} returned ${r.status}`)
  return r.json()
}

function cellStatus(map, req, cp, rec) {
  if (map.sem <= cp) return map.level >= req ? 'covered' : 'under'
  return map.sem < rec ? 'upcoming' : 'late'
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
      setError('Could not reach the FastAPI back end. Start it with: uvicorn app.main:app --port 8000')
    } finally { setBusy(false) }
  }

  useEffect(() => {
    Promise.all([fetch('/api/sample-jds').then(r => r.json()), fetch('/api/curriculum').then(r => r.json())])
      .then(([j, c]) => { setJds(j); setCurriculum(c); setText(j[0].text); run(j[0].text) })
      .catch(() => setError('Could not reach the FastAPI back end. Start it with: uvicorn app.main:app --port 8000'))
  }, [])

  return (
    <div className="min-h-screen font-sans">
      <header className="flex flex-wrap items-center justify-between gap-4 px-8 py-5">
        <div className="flex items-baseline gap-4">
          <h1 className="text-3xl font-bold tracking-tight">CurriculumLens</h1>
          <span className="rounded-full border border-amber-600/50 bg-amber-100/70 px-3 py-1 text-sm font-semibold text-amber-900">Round 1 prototype · sample data</span>
        </div>
        <nav className="glass flex gap-1 p-1">
          {[['faculty', 'Faculty: gap map'], ['student', 'Student: next steps']].map(([k, l]) => (
            <button key={k} onClick={() => setView(k)}
              className={`rounded-xl px-5 py-2.5 text-sm font-semibold transition ${view === k ? 'bg-amber-700 text-white' : 'text-stone-700 hover:bg-white/60'}`}>{l}</button>
          ))}
        </nav>
      </header>

      {error && <p className="mx-8 mb-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">{error}</p>}

      <main className="grid gap-6 px-8 pb-10 lg:grid-cols-[380px_minmax(0,1fr)]">
        <JDPanel jds={jds} text={text} setText={setText} run={run} busy={busy} analysis={analysis} picked={picked} setPicked={setPicked} />
        {view === 'faculty'
          ? <GapMap curriculum={curriculum} analysis={analysis} picked={picked} setPicked={setPicked} />
          : <StudentView student={student} />}
      </main>
    </div>
  )
}

function JDPanel({ jds, text, setText, run, busy, analysis, picked, setPicked }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="glass p-5">
        <h2 className="text-lg font-semibold">1. Paste a job description</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {jds.map(j => (
            <button key={j.id} onClick={() => { setText(j.text); run(j.text) }}
              className="rounded-lg border border-amber-600/40 bg-white/70 px-3 py-1.5 text-sm font-medium hover:bg-amber-50">{j.title}</button>
          ))}
        </div>
        <p className="mt-2 text-xs text-stone-600">Sample job descriptions written for this demo.</p>
        <textarea value={text} onChange={e => setText(e.target.value)} rows={9}
          className="mt-3 w-full rounded-xl border border-amber-700/30 bg-white/80 p-3 text-[15px] leading-relaxed focus:outline-2 focus:outline-amber-600" />
        <button onClick={() => run(text)} disabled={busy}
          className="mt-3 w-full rounded-xl bg-amber-700 py-3 font-semibold text-white shadow hover:bg-amber-800 disabled:opacity-60">
          {busy ? 'Analysing…' : 'Analyse against the curriculum'}
        </button>
      </div>
      {analysis && (
        <div className="glass p-5">
          <h2 className="text-lg font-semibold">2. Skills the job asks for</h2>
          <p className="mt-1 text-xs text-stone-600">{analysis.extraction}. Level from the job's action words.</p>
          <ul className="mt-3 flex flex-col gap-2">
            {analysis.required.map(r => (
              <li key={r.skill}>
                <button onClick={() => setPicked(r.skill)}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm ${picked === r.skill ? 'border-amber-700 bg-amber-50' : 'border-transparent hover:bg-white/60'}`}>
                  <span className="font-medium">{r.name} <span className="text-stone-500">· {r.level_name}</span></span>
                  <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function GapMap({ curriculum, analysis, picked, setPicked }) {
  if (!curriculum || !analysis) return <div className="glass p-8 text-stone-600">Loading the gap map…</div>
  const cp = analysis.checkpoint_semester, rec = analysis.recruitment_semester
  const req = analysis.required
  const sel = req.find(r => r.skill === picked)
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        {Object.entries(STATUS).map(([k, s]) => (
          <div key={k} className={`rounded-xl border px-4 py-2 ${s.cls}`}>
            <span className="text-2xl font-bold">{analysis.summary[k]}</span> <span className="text-sm font-semibold">{s.label}</span>
          </div>
        ))}
      </div>

      <div className="glass overflow-x-auto p-4">
        <h2 className="px-1 text-lg font-semibold">3. Semester gap map</h2>
        <p className="px-1 text-xs text-stone-600">{curriculum.label} Checkpoint: end of Semester {cp}. Recruitment starts in Semester {rec}.</p>
        <table className="mt-3 w-full border-separate border-spacing-1 text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 min-w-52 bg-transparent text-left font-semibold">Course</th>
              {req.map(r => (
                <th key={r.skill} onClick={() => setPicked(r.skill)}
                  className={`min-w-24 cursor-pointer rounded-md px-1 py-1 text-center align-bottom text-xs font-semibold ${picked === r.skill ? 'bg-amber-200' : 'hover:bg-white/60'}`}>
                  {r.name}<div className="font-normal text-stone-500">needs {r.level_name}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {curriculum.semesters.flatMap(sem => [
              sem.sem === rec && (
                <tr key={`rec-${sem.sem}`}><td colSpan={req.length + 1} className="py-1">
                  <div className="border-t-2 border-dashed border-orange-600 pt-1 text-xs font-semibold text-orange-800">Recruitment starts</div>
                </td></tr>
              ),
              ...sem.courses.map((c, i) => (
                <tr key={c.code} className={sem.sem === cp ? 'bg-amber-200/50' : ''}>
                  <td className="rounded-md px-2 py-1.5">
                    <span className="mr-2 text-xs font-semibold text-stone-500">{i === 0 ? `Sem ${sem.sem}` : ''}</span>
                    <span className="font-medium">{c.code}</span> <span className="text-stone-600">{c.name}</span>
                  </td>
                  {req.map(r => {
                    const hits = c.cos.flatMap(co => co.skills.filter(s => s.skill === r.skill).map(s => ({ ...s, co: co.id })))
                    if (!hits.length) return <td key={r.skill} className="rounded-md bg-white/30" />
                    const best = hits.reduce((a, b) => (b.level > a.level ? b : a))
                    const st = cellStatus({ sem: sem.sem, level: best.level }, r.level, cp, rec)
                    return (
                      <td key={r.skill} className={`rounded-md border text-center text-xs font-semibold ${STATUS[st].cls}`}>
                        {best.co} · {BLOOM[best.level]}
                      </td>
                    )
                  })}
                </tr>
              )),
            ])}
            <tr>
              <td className="px-2 pt-2 text-xs font-semibold text-stone-600">Status at checkpoint</td>
              {req.map(r => (
                <td key={r.skill} className={`rounded-md border px-1 py-1 text-center text-xs font-bold ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {sel && (
        <div className="gold p-5">
          <h2 className="text-lg font-semibold">Why “{sel.name}” is {STATUS[sel.status].label.toLowerCase()}</h2>
          <p className="mt-2 text-[15px]"><span className="font-semibold">Job description line:</span> “{sel.evidence}”</p>
          <p className="mt-1 text-[15px]"><span className="font-semibold">Asks for:</span> {sel.level_name} level</p>
          <p className="mt-1 text-[15px]"><span className="font-semibold">Rule result:</span> {sel.reason}</p>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {sel.mappings.length ? sel.mappings.map(m => (
              <li key={m.course + m.co}>Semester {m.sem}, {m.course_name} {m.co}: “{m.co_text}” ({BLOOM[m.level]})</li>
            )) : <li>No course outcome maps to this skill.</li>}
          </ul>
        </div>
      )}
    </section>
  )
}

function StudentView({ student }) {
  if (!student) return <div className="glass p-8 text-stone-600">Loading…</div>
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div className="glass flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="text-2xl font-bold">{student.student.name}</h2>
          <p className="text-sm text-stone-600">{student.student.label} Completed Semester {student.student.semester_completed}.</p>
        </div>
        <div className="flex gap-3">
          <div className="gold px-5 py-3 text-center">
            <div className="text-xs font-semibold uppercase tracking-wide text-amber-950">Semester 3 checkpoint</div>
            <div className="text-2xl font-bold">{student.checkpoint}</div>
            <div className="text-xs">{student.due_met} of {student.due} skills taught so far</div>
          </div>
          <div className="glass px-5 py-3 text-center">
            <div className="text-xs font-semibold uppercase tracking-wide text-stone-600">Role readiness</div>
            <div className="text-2xl font-bold">{student.band}</div>
            <div className="text-xs">{student.verified} of {student.total} skills course-verified</div>
          </div>
        </div>
      </div>
      <div className="glass overflow-x-auto p-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-stone-600">
              <th className="p-2">Skill</th><th className="p-2">Needs</th><th className="p-2">Course evidence</th><th className="p-2">Self-reported (not counted)</th><th className="p-2">Next step</th>
            </tr>
          </thead>
          <tbody>
            {student.rows.map(r => (
              <tr key={r.skill} className="border-t border-amber-800/15 align-top">
                <td className="p-2 font-semibold">{r.name}</td>
                <td className="p-2">{r.level_name}</td>
                <td className="p-2">{r.evidence.length ? r.evidence.join(', ') : <span className="text-stone-500">None yet</span>}</td>
                <td className="p-2 text-stone-600">{r.self_reported ?? '—'}</td>
                <td className="p-2">{r.verified ? <span className="font-semibold text-emerald-800">Met</span> : r.next_step}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-stone-600">{student.rules}</p>
    </section>
  )
}
