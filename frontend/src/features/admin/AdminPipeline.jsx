import { useEffect, useMemo, useState } from 'react'
import { Async, Button, Select, cx, inputCls } from '../../components/ui'
import { api, qs } from '../../lib/api'
import { useApi } from '../../lib/hooks'

/* Admin demo: a visual walk-through of the AI pipeline (screening + mapping). Not part of the product's
   student/mentor/placement flows, and it never touches student data. Numbers come from the live knowledge bases. */

const STATUS = {
  covered: ['Taught (core course)', 'text-accent-cyan border-accent-cyan/50 bg-accent-cyan/10'],
  elective_only: ['Only in an elective', 'text-accent-violet border-accent-violet/50 bg-accent-violet/10'],
  partial: ['Partly touched on', 'text-warning border-warning/50 bg-warning/10'],
  gap: ['Gap: not in syllabus', 'text-[#ff9ec4] border-[#ff9ec4]/50 bg-[#ff9ec4]/10'],
  not_published: ['Syllabus not published', 'text-text-secondary border-border-subtle bg-surface-2'],
}
/* split a regex on its top-level | only, and strip regex syntax so the terms read as words */
function terms(rx) {
  if (!rx) return []
  const out = []; let depth = 0, cur = ''
  for (const ch of rx) {
    if (ch === '(' ) depth++
    if (ch === ')') depth--
    if (ch === '|' && depth === 0) { out.push(cur); cur = '' } else cur += ch
  }
  out.push(cur)
  return out.map((t) => t.replace(/\\b/g, '').replace(/\(\?![^)]*\)/g, '').replace(/\[([a-z])([a-z])\]/gi, '$1/$2').replace(/\(([^)]*)\)/g, (_, g) => `(${g.replace(/\|/g, '/')})`).replace(/[\\^$?+*]/g, '').trim()).filter(Boolean)
}

const Status = ({ s }) => <span className={cx('inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold', STATUS[s]?.[1])}>{STATUS[s]?.[0] || s}</span>

function stages(d) {
  const s = d.sources, c = d.coverage
  return [
    { id: 'sources', group: 'Screening', title: 'Collect sources', icon: '📄', stat: `${s.courses} courses · ${s.jds} JDs · ${s.roadmaps} roadmaps`,
      what: 'Three kinds of input go in. VTU syllabus PDFs (2022 and 2025 schemes) give the institution’s curriculum. roadmap.sh roadmaps give the structure of each career path. Job descriptions from companies that hire from VTU colleges show what employers actually ask for.',
      inputs: ['VTU syllabus PDFs', 'roadmap.sh roadmaps (29, merged PDF)', `${s.jds} job descriptions (LinkedIn and company career pages)`], outputs: ['Raw text and vector shapes, kept for traceability'] },
    { id: 'extract', group: 'Screening', title: 'Extract and structure', icon: '🧩', stat: `${s.outcomes} course outcomes · ${s.with_bloom} with Bloom’s level`,
      what: 'Each syllabus is split into courses, course objectives and course outcomes, with Bloom’s level and any CO–PO mapping. Roadmap PDFs are read as shapes: topic boxes, sub-topic boxes, legend markers and the connector lines between them, each with its page number. Job descriptions are reduced to required and preferred skills.',
      inputs: ['Syllabus text', 'Roadmap PDF shapes', 'JD text'], outputs: [`${s.outcomes} outcomes (${s.with_copo_vtu} with VTU CO–PO, ${s.with_copo_borrowed} with borrowed CO–PO)`, `${s.roadmap_nodes_used} roadmap topics used, each with its page`, 'Skills per JD'] },
    { id: 'kb', group: 'Screening', title: 'Build two knowledge bases', icon: '🗂️', stat: `${s.requirements} requirements across ${s.roles} roles`,
      what: 'Knowledge Base A is the curriculum: courses and outcomes per programme and scheme. Knowledge Base B is career requirements: each role’s skills, built from roadmap topics and checked against the JDs. Every requirement points at real roadmap topics; the build stops if a pointer doesn’t exist. Each requirement gets a level (Fundamentals → Year 1, Intermediate → Year 2, Advanced → Year 3, Specialisation → Sem 7).',
      inputs: ['Structured syllabus', 'Roadmap topics', 'JD skills'], outputs: [`KB A: ${s.courses} courses, ${s.programmes} programmes`, `KB B: ${s.requirements} requirements (${s.pending_validation} levels waiting for faculty validation)`] },
    { id: 'retrieve', group: 'Mapping', title: 'Retrieve candidate outcomes', icon: '🔎', stat: 'TF-IDF index per programme',
      what: 'For each requirement, the pipeline builds a query from its name, description and roadmap topics, and retrieves the most similar course outcomes from that programme’s syllabus, only from semesters up to the requirement’s year. These are candidates, not answers.',
      inputs: ['Requirement + roadmap topics', 'Programme’s course outcomes'], outputs: ['Top outcomes with similarity scores'] },
    { id: 'rules', group: 'Mapping', title: 'Rules engine decides', icon: '⚖️', stat: `${Object.values(c).reduce((a, b) => a + b, 0)} decisions`,
      what: 'Each requirement has strong terms and weak terms. A strong term in a core course’s outcome means covered; only in an elective means elective-only; only a weak term or a course title means partial; nothing means a gap. Gap = requirement − curriculum coverage. Ambiguity is never quietly counted as covered.',
      inputs: ['Strong and weak term lists', 'Course outcomes up to the requirement’s year'], outputs: [`${c.covered} covered · ${c.elective_only} elective-only · ${c.partial} partial · ${c.gap} gaps · ${c.not_published} unpublished`] },
    { id: 'llm', group: 'Mapping', title: 'LLM review (optional)', icon: '🤖', stat: d.llm.configured ? 'On' : 'Off: no API key',
      what: 'Only the uncertain cases (partial and gap) go to Claude, together with the retrieved outcomes. Claude must answer in a fixed format and may only cite outcomes it was given, so it can’t invent coverage. Without an API key this step is skipped and the rules engine’s decision stands.',
      inputs: ['Uncertain decisions', 'Retrieved outcomes (the only evidence allowed)'], outputs: ['Verdict + supporting outcome ids, schema-checked'] },
    { id: 'place', group: 'Output', title: 'Place on the student’s timeline', icon: '🗺️', stat: 'Semester 1 → 7',
      what: 'Each requirement is placed in the semester of the closest related course within its year, or the second semester of that year if none. The student sees it on their semester roadmap with what to learn, whether the syllabus teaches it, and a practice task.',
      inputs: ['Coverage decision', 'Semester of matched / related course'], outputs: ['Per-semester roadmap for every role'] },
    { id: 'verify', group: 'Output', title: 'Mentor verifies, analytics update', icon: '✅', stat: 'Only approvals count',
      what: 'Coverage is not mastery. A student’s skill becomes proven only when their assigned mentor approves the proof they send. Placement analytics count proven skills only; submissions waiting for review never count.',
      inputs: ['Student proof (repo, link, document)', 'Mentor decision'], outputs: ['Verified skills → student progress → placement dashboards'] },
  ]
}

function Flow({ d, active, setActive }) {
  const st = stages(d)
  const groups = ['Screening', 'Mapping', 'Output']
  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex min-w-[1100px] items-stretch">
        {groups.map((g, gi) => (
          <div key={g} className="flex flex-1 flex-col">
            <p className={cx('mb-2 text-center text-xs font-semibold uppercase tracking-[0.18em]', ['text-accent-cyan', 'text-accent-violet', 'text-success'][gi])}>{gi + 1}. {g}</p>
            <div className={cx('flex flex-1 items-stretch rounded-2xl border border-dashed p-2', ['border-accent-cyan/30', 'border-accent-violet/30', 'border-success/30'][gi])}>
              {st.filter((x) => x.group === g).map((x, i, arr) => {
                const idx = st.indexOf(x)
                return (
                  <div key={x.id} className="flex flex-1 items-center">
                    <button onClick={() => setActive(idx)} aria-pressed={active === idx}
                      className={cx('flex h-full w-full flex-col rounded-xl border p-3 text-left transition', active === idx ? 'border-accent-cyan bg-[#0b2033] shadow-[0_0_24px_rgba(86,217,245,0.2)]' : 'border-border-subtle bg-surface-1 hover:border-accent-cyan/50')}>
                      <span className="text-xl" aria-hidden="true">{x.icon}</span>
                      <span className="mt-1 text-[11px] font-mono text-text-muted">Step {idx + 1}</span>
                      <span className="font-semibold leading-snug text-text-primary">{x.title}</span>
                      <span className="mt-1 text-xs text-text-secondary">{x.stat}</span>
                    </button>
                    {i < arr.length - 1 && <Arrow />}
                  </div>
                )
              })}
            </div>
          </div>
        )).reduce((acc, el, i) => (i ? [...acc, <div key={`a${i}`} className="flex items-center pt-6"><Arrow /></div>, el] : [el]), [])}
      </div>
    </div>
  )
}

function Arrow() {
  return (
    <span className="relative mx-1 block h-0.5 w-6 shrink-0 overflow-hidden rounded bg-accent-cyan/25" aria-hidden="true">
      <span className="flow-dot absolute top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-accent-cyan" />
    </span>
  )
}

function StageDetail({ s }) {
  return (
    <section className="mt-4 grid gap-5 rounded-2xl border border-accent-cyan/30 bg-[#0a1726]/90 p-5 lg:grid-cols-[1.4fr_1fr_1fr]">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent-cyan">{s.group}</p>
        <h3 className="mt-1 font-display text-xl font-semibold">{s.icon} {s.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">{s.what}</p>
      </div>
      <div><h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted">Goes in</h4><ul className="mt-2 space-y-1.5 text-sm">{s.inputs.map((x) => <li key={x} className="flex gap-2"><span className="text-accent-cyan" aria-hidden="true">→</span>{x}</li>)}</ul></div>
      <div><h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted">Comes out</h4><ul className="mt-2 space-y-1.5 text-sm">{s.outputs.map((x) => <li key={x} className="flex gap-2"><span className="text-success" aria-hidden="true">✓</span>{x}</li>)}</ul></div>
    </section>
  )
}

function Highlight({ text, term }) {
  if (!term) return text
  const i = text.toLowerCase().indexOf(term.toLowerCase())
  if (i < 0) return text
  return <>{text.slice(0, i)}<mark className="rounded bg-accent-cyan/25 px-0.5 text-text-primary">{text.slice(i, i + term.length)}</mark>{text.slice(i + term.length)}</>
}

function StepBox({ n, title, children, tone = 'cyan' }) {
  return (
    <li className="relative pl-12">
      <span className={cx('absolute left-0 top-0 grid h-8 w-8 place-items-center rounded-full font-display text-sm font-semibold', tone === 'cyan' ? 'bg-accent-cyan/15 text-accent-cyan' : tone === 'violet' ? 'bg-accent-violet/15 text-accent-violet' : 'bg-success/15 text-success')}>{n}</span>
      <h4 className="font-semibold text-text-primary">{title}</h4>
      <div className="mt-2">{children}</div>
    </li>
  )
}

function Trace({ d }) {
  const [role, setRole] = useState('backend')
  const reqs = d.roles.find((r) => r.id === role)?.requirements || []
  const [req, setReq] = useState('be-sql')
  const [prog, setProg] = useState('CSE')
  const [scheme, setScheme] = useState('2022')
  useEffect(() => { if (!reqs.some((r) => r.id === req)) setReq(reqs[0]?.id) }, [role]) // eslint-disable-line react-hooks/exhaustive-deps
  const t = useApi(req ? `/api/admin/trace${qs({ requirement: req, programme: prog, scheme })}` : null)
  return (
    <section className="rounded-2xl border border-border-subtle bg-surface-1/80 p-5">
      <h2 className="font-display text-xl font-semibold">Trace one requirement through the pipeline</h2>
      <p className="mt-1 text-sm text-text-secondary">Pick a career skill and a programme. This runs the real retrieval and rules engine live and shows each step.</p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <Select label="Role" value={role} onChange={setRole} options={d.roles.map((r) => ({ value: r.id, label: r.name }))} />
        <Select label="Requirement" value={req || ''} onChange={setReq} options={reqs.map((r) => ({ value: r.id, label: r.name }))} />
        <Select label="Programme" value={prog} onChange={setProg} options={d.programmes.map((p) => ({ value: p, label: p }))} />
        <Select label="Scheme" value={scheme} onChange={setScheme} options={[{ value: '2022', label: '2022 scheme' }, { value: '2025', label: '2025 scheme' }]} />
      </div>
      <Async q={t} rows={4}>
        {(x) => {
          const q = x.requirement
          const maxScore = Math.max(0.01, ...x.retrieval.results.map((r) => r.score))
          return (
            <ol className="mt-6 space-y-7 border-l border-dashed border-border-subtle pl-0 [&>li]:ml-[-1px]">
              <StepBox n={1} title={`The requirement: ${q.name} (${q.role})`}>
                <p className="text-sm text-text-secondary">{q.description} Placed in {q.level === 'specialisation' ? 'Sem 7' : `Year ${Math.ceil(q.semester_band[0] / 2)}`} (semesters {q.semester_band.join('–')}) from its roadmap stage{q.validation_status === 'ai_inferred_pending_validation' ? '; AI-inferred, waiting for faculty validation' : ''}.</p>
                <div className="mt-2 flex flex-wrap gap-1.5">{q.roadmap_nodes.map((n) => <span key={n.node_id} className="rounded-md border border-border-subtle bg-surface-2 px-2 py-0.5 text-xs">{n.roadmap}: {n.label}{n.page ? <span className="text-text-muted"> · p.{n.page}</span> : ''}</span>)}</div>
                <p className="mt-2 text-xs text-text-muted">Asked for in {q.jd_support.count || 0} of {q.jd_support.of || 0} collected job descriptions for this role.</p>
              </StepBox>
              <StepBox n={2} title={`Retrieval: closest course outcomes in ${x.programme} (${x.scheme} scheme)`} tone="violet">
                <p className="text-xs text-text-muted">Searched {x.outcomes_searched} outcomes in {x.courses_searched} courses, up to Semester {Math.max(...q.semester_band)}. Query: “{x.retrieval.query.slice(0, 140)}{x.retrieval.query.length > 140 ? '…' : ''}”</p>
                {x.retrieval.results.length ? (
                  <ul className="mt-2 space-y-2">{x.retrieval.results.map((r, i) => (
                    <li key={i} className="grid grid-cols-[110px_1fr] items-start gap-3 text-sm">
                      <span><span className="block h-1.5 rounded-full bg-accent-violet" style={{ width: `${(100 * r.score) / maxScore}%` }} aria-hidden="true" /><span className="font-mono text-[11px] text-text-muted">score {r.score}</span></span>
                      <span><span className="font-mono text-xs text-text-muted">{r.code} {r.co} · Sem {r.semester}{r.elective ? ' · elective' : ''}</span><span className="block text-text-primary">{r.text}</span></span>
                    </li>
                  ))}</ul>
                ) : <p className="mt-2 text-sm text-text-secondary">Nothing similar enough was found.</p>}
                <p className="mt-2 text-xs text-text-muted">These are only candidates. They feed the LLM review when it’s on; they never count as coverage by themselves.</p>
              </StepBox>
              <StepBox n={3} title="Rules engine: look for the requirement’s terms in the outcomes">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-text-muted">Strong terms:</span>{terms(q.strong_terms).slice(0, 10).map((t) => <code key={t} className="rounded bg-accent-cyan/10 px-1.5 py-0.5 text-accent-cyan">{t}</code>)}
                  {q.weak_terms && <><span className="ml-2 text-text-muted">Weak terms:</span>{terms(q.weak_terms).slice(0, 6).map((t) => <code key={t} className="rounded bg-surface-3 px-1.5 py-0.5">{t}</code>)}</>}
                </div>
                {x.rule_hits.length ? (
                  <ul className="mt-3 space-y-2">{x.rule_hits.map((h, i) => (
                    <li key={i} className="rounded-lg bg-surface-2/70 p-2.5 text-sm">
                      <span className="font-mono text-xs text-text-muted">{h.code}{h.co ? ` ${h.co}` : ''} · Sem {h.semester} · {h.elective ? 'elective' : 'core'} · {h.where} · <span className={h.strength === 'strong' ? 'text-accent-cyan' : 'text-warning'}>{h.strength}</span></span>
                      <span className="block text-text-primary"><Highlight text={h.text} term={h.term} /></span>
                    </li>
                  ))}</ul>
                ) : <p className="mt-3 text-sm text-text-secondary">No outcome up to this year contains any of the terms.</p>}
                {x.later_hits.length > 0 && <p className="mt-2 text-xs text-text-muted">Also found later in the syllabus: {x.later_hits.map((h) => `${h.code} (Sem ${h.semester})`).join(', ')}.</p>}
              </StepBox>
              <StepBox n={4} title="Decision" tone="green">
                <div className="flex flex-wrap items-center gap-3"><Status s={x.decision.status} /><span className="text-sm text-text-secondary">Shown on the timeline in <span className="font-semibold text-text-primary">Semester {x.decision.semester}</span></span></div>
                <p className="mt-2 text-sm text-text-primary">{x.decision.rationale}</p>
                <p className="mt-2 text-xs text-text-muted">LLM review: {x.llm_configured ? 'available; would run here only if the result were partial or a gap.' : 'off (no API key), so the rules engine’s decision stands.'}{x.stored ? ` Stored result: ${STATUS[x.stored.status]?.[0]} (${x.stored.method}).` : ''}</p>
              </StepBox>
            </ol>
          )
        }}
      </Async>
    </section>
  )
}

function Screen({ d }) {
  const [role, setRole] = useState('backend')
  const sample = useMemo(() => d.sample_jds.find((j) => j.role === role), [d, role])
  const [text, setText] = useState('')
  const [res, setRes] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true); setErr(null)
    try { setRes(await api('/api/admin/screen-jd', { method: 'POST', body: { role, text } })) } catch (x) { setErr(x.data?.errors?.text || x.message) } finally { setBusy(false) }
  }
  return (
    <section className="rounded-2xl border border-border-subtle bg-surface-1/80 p-5">
      <h2 className="font-display text-xl font-semibold">Screen a job description</h2>
      <p className="mt-1 text-sm text-text-secondary">Paste a posting. The pipeline splits it into the skills it names and checks each one against the role: green if the role needs it, grey if not. New skills a posting asks for go to faculty for validation; they never change the knowledge base automatically.</p>
      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <Select label="Role" value={role} onChange={(v) => { setRole(v); setRes(null) }} options={d.roles.map((r) => ({ value: r.id, label: r.name }))} />
            {sample && <Button variant="secondary" onClick={() => setText(sample.text)}>Use a real {sample.company} posting</Button>}
          </div>
          <label htmlFor="jd" className="sr-only">Job description text</label>
          <textarea id="jd" rows={9} className={cx(inputCls, 'h-auto py-2')} placeholder="Paste the requirements section of a job posting" value={text} onChange={(e) => setText(e.target.value)} />
          {err && <p role="alert" className="text-sm text-danger">⚠ {err}</p>}
          <Button onClick={run} disabled={busy || text.trim().length < 40}>{busy ? 'Screening…' : 'Screen and map'}</Button>
        </div>
        <div>
          {res ? (
            <div className="space-y-5">
              <p className="text-sm text-text-secondary">
                Method: {res.method === 'llm' ? 'Claude, constrained to this role’s requirement list' : 'rules (term matching; no API key)'}.
                {' '}The posting names <span className="font-semibold text-success">{res.terms_match.length}</span> thing{res.terms_match.length === 1 ? '' : 's'} this role needs
                {' '}and <span className="font-semibold text-text-primary">{res.terms_other.length}</span> it doesn’t, covering <span className="font-semibold text-text-primary">{res.matched.length} of {res.matched.length + res.not_mentioned.length}</span> {res.role} skills.
              </p>
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-success">Matches the {res.role} role ({res.terms_match.length})</h3>
                {res.terms_match.length ? (
                  <ul className="mt-2 divide-y divide-success/15 overflow-hidden rounded-xl border border-success/40 bg-success/[0.06]">
                    {res.terms_match.map((t, i) => (
                      <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3 py-2 text-sm">
                        <span className="font-medium text-success">✓ {t.term}</span>
                        <span className="text-xs text-text-secondary">→ {t.requirement}{t.strength === 'weak' ? ' (weak match)' : ''}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-sm text-text-muted">Nothing in this posting matches the role.</p>}
              </section>
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">Doesn’t match the {res.role} role ({res.terms_other.length})</h3>
                {res.terms_other.length ? (
                  <ul className="mt-2 divide-y divide-border-subtle/60 overflow-hidden rounded-xl border border-border-subtle bg-surface-2/40">
                    {res.terms_other.map((t, i) => (
                      <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3 py-2 text-sm">
                        <span className="text-text-secondary">{t.term}</span>
                        <span className="text-xs text-text-muted">{t.other_role ? `belongs to ${t.other_role}` : 'not in any of our 9 roles'}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-sm text-text-muted">Everything in the posting matches the role.</p>}
              </section>
              {res.not_mentioned.length > 0 && (
                <details className="text-sm">
                  <summary className="cursor-pointer text-text-secondary">{res.role} skills this posting doesn’t ask for ({res.not_mentioned.length})</summary>
                  <p className="mt-2 text-text-muted">{res.not_mentioned.map((m) => m.name).join(' · ')}</p>
                </details>
              )}
              {res.new_skills_pending_validation.length > 0 && <p className="text-sm text-warning">New skills for faculty validation: {res.new_skills_pending_validation.join(', ')}</p>}
            </div>
          ) : <div className="grid h-full min-h-[200px] place-items-center rounded-xl border border-dashed border-border-subtle p-6 text-center text-sm text-text-muted">Results appear here: every skill the posting names, in green if the role needs it and grey if it doesn’t.</div>}
        </div>
      </div>
    </section>
  )
}

export default function AdminPipeline() {
  const q = useApi('/api/admin/pipeline')
  const [active, setActive] = useState(0)
  return (
    <div className="fade-in">
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent-cyan">Pipeline demo · not part of the student, mentor or placement portals</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">How CurriculumLens screens and maps</h1>
        <p className="mt-2 max-w-3xl text-text-secondary">From VTU syllabi, roadmap.sh roadmaps and job descriptions to a semester-by-semester roadmap for each student. Click a step to see what happens in it, then trace a real requirement or screen a job posting below.</p>
      </header>
      <Async q={q} rows={6}>
        {(d) => (
          <div className="space-y-8">
            <section>
              <Flow d={d} active={active} setActive={setActive} />
              <StageDetail s={stages(d)[active]} />
              <div className="mt-3 flex justify-between">
                <Button variant="secondary" size="sm" disabled={active === 0} onClick={() => setActive(active - 1)}>← Previous step</Button>
                <Button variant="secondary" size="sm" disabled={active === stages(d).length - 1} onClick={() => setActive(active + 1)}>Next step →</Button>
              </div>
            </section>
            <Trace d={d} />
            <Screen d={d} />
          </div>
        )}
      </Async>
    </div>
  )
}
