import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Async, Button, ConfirmDialog, DataTable, Drawer, EmptyState, Field, PageHeader, Panel, Select, Stat, StatusBadge, Tabs, Tag, cx, inputCls, useToast } from '../../components/ui'
import SkillMap, { Legend, NextSteps } from '../student/SkillMap'
import { SkillDetail } from '../student/SkillDetail'
import { ProgressBar } from '../student/RoadmapPage'
import StatsPage from '../student/StatsPage'
import { api, qs } from '../../lib/api'
import { useApi } from '../../lib/hooks'

export function MentorDashboard() {
  const q = useApi('/api/mentor/dashboard')
  const nav = useNavigate()
  return (
    <Async q={q}>
      {(d) => (
        <div className="fade-in">
          <PageHeader eyebrow="Faculty Mentor" title="Assigned mentees" description={`${d.mentor} · ${d.assigned} students assigned to you. You can see only these students.`}>
          </PageHeader>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Assigned students" value={d.assigned} />
            <Stat label="Evidence awaiting review" value={d.awaiting_review} sub={<Link className="text-accent-cyan hover:underline" to="/mentor/reviews">Open review queue →</Link>} />
            <Stat label="Revisions requested" value={d.revision_requested} sub="Waiting on the student" />
            <Stat label="Skills verified (30 days)" value={d.verified_this_month} />
          </div>
          <Panel title="Mentees" bodyClass="p-0">
            <DataTable caption="Assigned mentees" rows={d.students} onRowClick={(r) => nav(`/mentor/students/${r.id}`)} columns={[
              { key: 'usn', label: 'USN', className: 'font-mono text-xs whitespace-nowrap' },
              { key: 'name', label: 'Name', render: (r) => <Link to={`/mentor/students/${r.id}`} className="font-medium hover:text-accent-cyan hover:underline" onClick={(e) => e.stopPropagation()}>{r.name || <span className="text-text-muted">Profile not completed</span>}</Link> },
              { key: 'programme', label: 'Branch' },
              { key: 'batch', label: 'Batch', className: 'tabular' },
              { key: 'semester', label: 'Sem', className: 'tabular' },
              { key: 'roles', label: 'Preferred roles', sortable: false, render: (r) => r.roles.length ? <span className="flex flex-wrap gap-1">{r.roles.map((x) => <Tag key={x.id}>{x.name}</Tag>)}</span> : <span className="text-text-muted">None chosen</span> },
              { key: 'progress', label: 'First-choice role', sortValue: (r) => (r.of ? r.progress / r.of : -1), render: (r) => r.focus_role ? <span><span className="tabular">{r.progress}/{r.of}</span> proven<span className="block text-xs text-text-muted">{r.focus_role}</span></span> : <span className="text-text-muted">—</span> },
              { key: 'next_skill', label: 'Should work on next', render: (r) => r.next_skill || <span className="text-text-muted">—</span> },
              { key: 'behind', label: 'Overdue skills', sortValue: (r) => r.behind?.length ?? 0, render: (r) => r.behind?.length ? <span title={r.behind.join(', ')} className="text-warning">{r.behind.length}: {r.behind.slice(0, 2).join(', ')}{r.behind.length > 2 ? '…' : ''}</span> : <span className="text-text-muted">None</span> },
              { key: 'awaiting_review', label: 'To review', className: 'tabular', render: (r) => r.awaiting_review ? <StatusBadge status="awaiting_review" label={`${r.awaiting_review}`} /> : <span className="text-text-muted">0</span> },
            ]} />
          </Panel>
        </div>
      )}
    </Async>
  )
}

export function ReviewQueue() {
  const [status, setStatus] = useState('awaiting_review')
  const q = useApi(`/api/mentor/reviews${qs({ status })}`)
  const nav = useNavigate()
  return (
    <div className="fade-in">
      <PageHeader eyebrow="Evidence review" title="Review queue" description="Approving proof marks the skill as verified for that student and updates their progression. Requesting changes sends your feedback back to them." />
      <div className="mb-4"><Tabs label="Filter by status" value={status} onChange={setStatus} tabs={[{ value: 'awaiting_review', label: 'Awaiting review' }, { value: 'revision_requested', label: 'Revision requested' }, { value: 'verified', label: 'Verified' }, { value: 'all', label: 'All' }]} /></div>
      <Async q={q}>
        {(rows) => rows.length ? (
          <DataTable caption="Evidence" rows={rows} onRowClick={(r) => nav(`/mentor/review/${r.id}`)} columns={[
            { key: 'student', label: 'Student', sortValue: (r) => r.student.name, render: (r) => <span><span className="font-medium">{r.student.name}</span><span className="block font-mono text-xs text-text-muted">{r.student.usn} · {r.student.programme}</span></span> },
            { key: 'req', label: 'Requirement', sortValue: (r) => r.requirement.name, render: (r) => <span>{r.requirement.name}<span className="block text-xs text-text-muted">{r.requirement.role}</span></span> },
            { key: 'kind', label: 'Proof', render: (r) => (r.kind === 'document' ? 'Document' : r.kind === 'repository' ? 'Repository' : 'Project link') },
            { key: 'submitted_at', label: 'Submitted', render: (r) => new Date(r.submitted_at).toLocaleDateString() },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            { key: 'go', label: '', sortable: false, render: (r) => <Link to={`/mentor/review/${r.id}`} className="text-accent-cyan hover:underline" onClick={(e) => e.stopPropagation()}>Open</Link> },
          ]} />
        ) : <EmptyState title="Nothing here">No evidence with this status from your mentees.</EmptyState>}
      </Async>
    </div>
  )
}

export function ReviewDetail() {
  const { eid } = useParams()
  const q = useApi(`/api/evidence/${eid}`)
  const [feedback, setFeedback] = useState('')
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const toast = useToast()
  const act = async () => {
    setBusy(true); setErr(null)
    try {
      await api(`/api/mentor/evidence/${eid}/review`, { method: 'POST', body: { decision: confirm, feedback } })
      toast(confirm === 'approve' ? 'Approved. The skill is now verified for this student.' : 'Feedback sent. The student can revise and resubmit.', 'success')
      setConfirm(null); setFeedback(''); q.reload()
    } catch (x) { setErr(x.message); setConfirm(null) } finally { setBusy(false) }
  }
  return (
    <Async q={q}>
      {(e) => (
        <div className="fade-in">
          <Link to="/mentor/reviews" className="text-sm text-accent-cyan hover:underline">← Back to queue</Link>
          <PageHeader eyebrow={`${e.student.name} · ${e.student.usn} · ${e.student.programme} · Sem ${e.student.semester}`} title={e.requirement_detail.name}
            description={e.requirement_detail.description}>
            <StatusBadge status={e.status} />
          </PageHeader>
          <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
            <Panel title="Submitted proof">
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-xs text-text-muted">Type</dt><dd>{e.kind === 'document' ? 'Document' : e.kind === 'repository' ? 'Git repository' : 'Project link'}</dd></div>
                <div><dt className="text-xs text-text-muted">Role</dt><dd>{e.requirement_detail.role}</dd></div>
                <div className="sm:col-span-2"><dt className="text-xs text-text-muted">Link or file</dt><dd className="break-all">
                  {e.url && <a href={e.url} target="_blank" rel="noreferrer noopener" className="text-accent-cyan hover:underline">{e.url}</a>}
                  {e.file_url && <a href={e.file_url} className="text-accent-cyan hover:underline">Download {e.filename}</a>}
                </dd></div>
                <div className="sm:col-span-2"><dt className="text-xs text-text-muted">Student's note</dt><dd className="text-text-secondary">{e.note || '—'}</dd></div>
              </dl>
              {e.reviews.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">Review history</h3>
                  <ul className="mt-2 space-y-2 text-sm">{e.reviews.map((r, i) => <li key={i} className="flex flex-wrap items-center gap-2"><StatusBadge status={r.decision} size="sm" /><span className="text-text-secondary">{r.reviewer} · {new Date(r.at).toLocaleString()}</span>{r.feedback && <span className="w-full text-text-primary">{r.feedback}</span>}</li>)}</ul>
                </div>
              )}
            </Panel>
            <Panel title="Decision">
              {e.can_review ? (
                <div className="space-y-4">
                  <Field label="Feedback to the student" id="fb" hint="Required when requesting changes.">
                    <textarea id="fb" rows={4} className={`${inputCls} h-auto py-2`} value={feedback} onChange={(x) => setFeedback(x.target.value)} />
                  </Field>
                  {err && <p role="alert" className="text-sm text-danger">⚠ {err}</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button variant="success" onClick={() => setConfirm('approve')}>✓ Approve and verify</Button>
                    <Button variant="danger" onClick={() => setConfirm('request_changes')} disabled={feedback.trim().length < 5}>↺ Request changes</Button>
                  </div>
                  <p className="text-xs text-text-muted">Check that the proof actually demonstrates this requirement. A link alone is not enough.</p>
                </div>
              ) : <p className="text-sm text-text-secondary">This evidence is {e.status_label.toLowerCase()}; no decision is pending.</p>}
              <Link to={`/mentor/students/${e.student.id}`} className="mt-5 inline-block text-sm text-accent-cyan hover:underline">View {e.student.name}'s progress →</Link>
            </Panel>
          </div>
          <ConfirmDialog open={!!confirm} busy={busy} onCancel={() => setConfirm(null)} onConfirm={act}
            variant={confirm === 'approve' ? 'success' : 'danger'} title={confirm === 'approve' ? 'Approve and verify this skill?' : 'Request changes?'}
            confirmLabel={confirm === 'approve' ? 'Approve and verify' : 'Send feedback'}>
            {confirm === 'approve' ? <>“{e.requirement_detail.name}” will become a verified skill for {e.student.name}. It will count in their roadmap, statistics and placement analytics.</> : <>The student will see your feedback and can resubmit. The skill stays unverified.</>}
          </ConfirmDialog>
        </div>
      )}
    </Async>
  )
}

export function MenteeDetail({ back = '/mentor', backLabel = 'All mentees', viewer = 'mentor' }) {
  const { id } = useParams()
  const [sp, setSp] = useSearchParams()
  const role = sp.get('role') || ''
  const skill = sp.get('skill')
  const rm = useApi(`/api/student/roadmap${qs({ student: id, role })}`)
  const setSkill = (k) => { const x = new URLSearchParams(sp); if (k) x.set('skill', k); else x.delete('skill'); setSp(x, { replace: !k }) }
  return (
    <Async q={rm}>
      {(d) => (
        <div className="fade-in">
          <Link to={back} className="text-sm text-accent-cyan hover:underline">← {backLabel}</Link>
          <PageHeader eyebrow={`${d.usn} · ${d.programme} · Batch ${d.batch} · Semester ${d.current_semester}`} title={d.student_name || 'Mentee'}
            description="Every skill the student’s chosen roles need, what they’ve proven, and what they should work on next. Click any skill for details and submissions.">
          </PageHeader>
          {d.needs_roles ? <EmptyState title="This student hasn’t chosen roles yet" /> : (
            <>
              <div className="mb-4"><Tabs label="Role" value={d.role.id} onChange={(r) => setSp({ role: r })} tabs={d.roles.map((r) => ({ value: r.id, label: r.name }))} /></div>
              <div className="mb-5 rounded-2xl border border-border-subtle bg-surface-1/80 p-4"><ProgressBar p={d.map.progress} you={false} /></div>
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                <aside className="order-first lg:order-last">
                  <div className="space-y-4 lg:sticky lg:top-20">
                    <section className="rounded-2xl border border-accent-cyan/25 bg-[#0a1726]/90 p-4">
                      <h2 className="font-display text-lg font-semibold">What they should do next</h2>
                      <p className="mb-3 mt-0.5 text-xs text-text-muted">Same list the student sees on their roadmap.</p>
                      <NextSteps steps={d.map.next_steps} onOpen={setSkill} you={false} />
                    </section>
                    <section className="rounded-2xl border border-border-subtle bg-surface-1/80 p-4"><Legend /></section>
                  </div>
                </aside>
                <div className="min-w-0 rounded-2xl border border-border-subtle bg-surface-1/40 p-3 sm:p-5">
                  <SkillMap map={d.map} onOpen={setSkill} linkSyllabus={false} />
                </div>
              </div>
              <h2 className="mb-3 mt-8 font-display text-xl font-semibold">Progress over time</h2>
              <StatsPage studentId={id} />
              <Drawer open={!!skill} onClose={() => setSkill(null)} subtitle={`${d.student_name} · ${d.role.name}`}
                title={d.map.semesters.flatMap((s) => s.skills).find((k) => k.id === skill)?.name || 'Skill'}>
                {skill && <SkillDetail rid={skill} studentId={id} viewer={viewer} />}
              </Drawer>
            </>
          )}
        </div>
      )}
    </Async>
  )
}

export function ResultsDrawer({ student, onClose }) {
  const bySem = {}
  for (const x of student?.records || []) (bySem[x.semester] ||= []).push(x)
  const failed = (student?.records || []).filter((x) => !x.passed)
  return (
    <Drawer open={!!student} onClose={onClose} subtitle={student ? `${student.usn} · Semester ${student.semester}` : ''} title={student ? `${student.name}: VTU results` : ''}>
      {student && (
        <div className="space-y-5">
          <p className="text-sm text-text-secondary">
            <span className="font-semibold text-text-primary">{student.records.length - failed.length} of {student.records.length}</span> subjects passed.
            {failed.length > 0 && <> Not yet passed: <span className="text-danger">{failed.map((x) => x.title).join(', ')}</span>.</>}
          </p>
          {Object.entries(bySem).map(([sem, rows]) => (
            <section key={sem}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">Semester {sem}</h3>
              <ul className="divide-y divide-border-subtle/60 rounded-xl border border-border-subtle bg-surface-1/80">
                {rows.map((x) => (
                  <li key={x.code} className={cx('flex items-center justify-between gap-3 px-3 py-2 text-sm', !x.passed && 'bg-danger/5')}>
                    <span className="min-w-0"><span className="text-text-primary">{x.title}</span><span className="ml-2 font-mono text-xs text-text-muted">{x.code}</span></span>
                    <StatusBadge size="sm" status={x.passed ? 'passed' : 'failed'} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Drawer>
  )
}

export function AcademicTables({ endpoint, scopeNote, filters }) {
  const q = useApi(endpoint)
  const [branch, setBranch] = useState('')
  const [open, setOpen] = useState(null)
  return (
    <Async q={q}>
      {(d) => {
        const branches = d.branches.map((b) => b.programme || b.branch)
        const cur = branch || branches[0]
        const rows = (d.branches.find((b) => (b.programme || b.branch) === cur) || { students: [] }).students
        return (
          <div>
            <div className="mb-4 flex flex-wrap items-end gap-3">
              {filters}
              {branches.length > 0 && <Select label="Branch" value={cur} onChange={setBranch} options={branches.map((b) => ({ value: b, label: b }))} />}
              {scopeNote && <span className="text-xs text-text-muted">{scopeNote}</span>}
            </div>
            {!rows.length ? <EmptyState title="No academic records in this view" /> : (
              <DataTable caption={`VTU results, ${cur}`} rows={rows.map((r) => ({ ...r, passed: r.passed ?? r.records.filter((x) => x.passed).length, failed: r.failed ?? r.records.filter((x) => !x.passed).length }))} columns={[
                { key: 'usn', label: 'USN', className: 'font-mono text-xs whitespace-nowrap' },
                { key: 'name', label: 'Name' },
                { key: 'semester', label: 'Current sem', className: 'tabular' },
                { key: 'passed', label: 'Subjects passed', className: 'tabular' },
                { key: 'failed', label: 'Not passed', className: 'tabular', render: (r) => r.failed ? <span className="text-danger">{r.records.filter((x) => !x.passed).map((x) => x.title).join(', ')}</span> : <StatusBadge status="passed" label="None" /> },
                { key: 'x', label: '', sortable: false, render: (r) => <button className="whitespace-nowrap text-accent-cyan hover:underline" onClick={() => setOpen(r)}>All {r.records.length} results →</button> },
              ]} />
            )}
            <ResultsDrawer student={open} onClose={() => setOpen(null)} />
          </div>
        )
      }}
    </Async>
  )
}

export function MentorAcademics() {
  return (
    <div className="fade-in">
      <PageHeader eyebrow="Academic records" title="VTU results of your mentees" description="Branch-wise subject results. Limited to your assigned mentees: wider branch access needs an institutional decision." />
      <AcademicTables endpoint="/api/mentor/academics" scopeNote="Scope: assigned mentees only" />
    </div>
  )
}
