import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Async, Button, Field, StatusBadge, Tabs, cx, inputCls, useToast } from '../../components/ui'
import { api, qs } from '../../lib/api'
import { useApi } from '../../lib/hooks'

/* Plain-language meaning of each state. "Proven" only ever comes from a mentor approving proof. */
export const STATE = {
  proven: { label: 'Proven', icon: '✓', ring: 'border-success/60', text: 'text-success', bg: 'bg-success/10' },
  sent: { label: 'Proof sent', icon: '⧗', ring: 'border-warning/60', text: 'text-warning', bg: 'bg-warning/10' },
  changes: { label: 'Changes requested', icon: '↺', ring: 'border-danger/60', text: 'text-danger', bg: 'bg-danger/10' },
  todo: { label: 'Not proven yet', icon: '○', ring: 'border-border-subtle', text: 'text-text-secondary', bg: 'bg-surface-2' },
}

export function SyllabusTag({ sy, className }) {
  const first = sy.courses?.[0]
  const map = {
    covered: ['text-accent-cyan border-accent-cyan/40', first ? `Taught in ${first.code.split(' / ')[0]}` : 'Taught in syllabus'],
    elective_only: ['text-accent-violet border-accent-violet/40', first ? `Elective: ${first.code.split(' / ')[0]}` : 'Only in an elective'],
    partial: ['text-text-secondary border-border-subtle', first ? `Touched on in ${first.code.split(' / ')[0]}` : 'Touched on in syllabus'],
    gap: ['text-[#ff9ec4] border-[#ff9ec4]/40', 'Not in your syllabus'],
    not_published: ['text-text-muted border-border-subtle', 'Syllabus not published'],
  }
  const [cls, text] = map[sy.state] || ['text-text-muted border-border-subtle', sy.label]
  return <span className={cx('inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium', cls, className)}>{text}</span>
}

export function EvidenceHistory({ history }) {
  if (!history.length) return <p className="text-sm text-text-muted">Nothing sent yet.</p>
  return (
    <ol className="space-y-3">
      {history.map((e) => (
        <li key={e.id} className="rounded-lg border border-border-subtle bg-surface-2/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">{e.kind === 'document' ? `Document: ${e.filename}` : e.kind === 'repository' ? 'Git repository' : 'Project link'}</span>
            <StatusBadge status={e.status} size="sm" />
          </div>
          {e.url && <a href={e.url} target="_blank" rel="noreferrer noopener" className="mt-1 block break-all text-sm text-accent-cyan hover:underline">{e.url}</a>}
          {e.file_url && <a href={e.file_url} className="mt-1 block text-sm text-accent-cyan hover:underline">Download file</a>}
          {e.note && <p className="mt-1 text-sm text-text-secondary">{e.note}</p>}
          <p className="mt-1 text-xs text-text-muted">Sent {new Date(e.submitted_at).toLocaleDateString()} · Semester {e.semester}</p>
          {e.reviews.map((r, i) => (
            <div key={i} className="mt-2 border-l-2 border-border-subtle pl-3 text-sm">
              <p className="text-xs text-text-secondary">{r.decision === 'approve' ? 'Approved' : 'Changes requested'} by {r.reviewer} · {new Date(r.at).toLocaleDateString()}</p>
              {r.feedback && <p className="mt-0.5 text-text-primary">“{r.feedback}”</p>}
            </div>
          ))}
        </li>
      ))}
    </ol>
  )
}

function SubmitForm({ rid, onDone, resubmit }) {
  const [kind, setKind] = useState('repository')
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  const [file, setFile] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErrors({})
    const form = new FormData()
    form.set('kind', kind); form.set('note', note)
    if (kind === 'document') { if (file) form.set('file', file) } else form.set('url', url)
    try {
      await api(`/api/student/requirement/${rid}/evidence`, { method: 'POST', form })
      toast('Proof sent to your mentor. The skill counts as proven once they approve it.', 'success')
      onDone()
    } catch (x) { setErrors(x.data?.errors || { form: x.message }) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Tabs label="Type of proof" value={kind} onChange={setKind} tabs={[{ value: 'repository', label: 'Git repository' }, { value: 'project', label: 'Project link' }, { value: 'document', label: 'Document' }]} />
      {kind === 'document' ? (
        <Field label="File" id="ev-file" error={errors.file} hint="PDF, image, ZIP, Markdown, Word, PowerPoint or notebook · up to 10 MB">
          <input id="ev-file" type="file" onChange={(e) => setFile(e.target.files[0] || null)} className="text-sm text-text-secondary file:mr-3 file:rounded-md file:border-0 file:bg-surface-3 file:px-3 file:py-2 file:text-text-primary" />
        </Field>
      ) : (
        <Field label={kind === 'repository' ? 'Repository link' : 'Project link'} id="ev-url" error={errors.url} hint={kind === 'repository' ? 'GitHub, GitLab or Bitbucket' : 'A live demo, portfolio page or write-up'}>
          <input id="ev-url" type="url" inputMode="url" placeholder="https://" className={inputCls} value={url} onChange={(e) => setUrl(e.target.value)} />
        </Field>
      )}
      <Field label="What should your mentor look at? (optional)" id="ev-note" hint="e.g. “The API is in /server; tests run with npm test.”">
        <textarea id="ev-note" rows={3} className={`${inputCls} h-auto py-2`} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {errors.kind && <p role="alert" className="text-sm text-danger">⚠ {errors.kind}</p>}
      {errors.form && <p role="alert" className="text-sm text-danger">⚠ {errors.form}</p>}
      <Button type="submit" disabled={busy}>{busy ? 'Sending…' : resubmit ? 'Send updated proof' : 'Send proof to mentor'}</Button>
    </form>
  )
}

function Section({ title, children }) {
  return (
    <section className="border-t border-border-subtle pt-4 first:border-0 first:pt-0">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">{title}</h3>
      {children}
    </section>
  )
}

function StatusBlock({ k, d, viewer }) {
  const st = STATE[k.state]
  const lastFeedback = d.history.flatMap((e) => e.reviews).filter((r) => r.decision !== 'approve' && r.feedback).at(-1)
  const you = viewer === 'student'
  const msg = {
    proven: `${you ? 'Your' : 'The student’s'} mentor approved the proof${k.proven_at ? ` on ${new Date(k.proven_at).toLocaleDateString()}` : ''}.${k.proven_via_other_role ? ' (Proven through another role that needs the same skill.)' : ''}`,
    sent: `${you ? 'Your proof is' : 'Proof is'} with the mentor for review. It doesn’t count until they approve it.`,
    changes: `The mentor asked for changes. ${you ? 'Update your work and send it again below.' : ''}`,
    todo: you ? 'You haven’t sent proof for this skill yet.' : 'No proof sent yet.',
  }[k.state]
  return (
    <div className={cx('rounded-xl border p-4', st.ring, st.bg)}>
      <p className={cx('flex items-center gap-2 font-semibold', st.text)}><span aria-hidden="true">{st.icon}</span>{st.label}</p>
      <p className="mt-1 text-sm text-text-secondary">{msg}</p>
      {k.state === 'changes' && lastFeedback && <p className="mt-2 rounded-lg bg-canvas/60 p-2.5 text-sm text-text-primary">“{lastFeedback.feedback}” <span className="text-text-muted">— {lastFeedback.reviewer}</span></p>}
    </div>
  )
}

/* Everything about one skill: what it is, why it matters, what to learn, where the syllabus covers it, how to prove it. */
export function SkillDetail({ rid, studentId, viewer = 'student', onChanged, onShowCourses }) {
  const q = useApi(`/api/student/requirement/${rid}${qs({ student: studentId })}`)
  return (
    <Async q={q} rows={6}>
      {(d) => {
        const k = d.skill
        const sy = k.syllabus
        const reload = () => { q.reload(); onChanged?.() }
        return (
          <div className="space-y-5">
            <StatusBlock k={k} d={d} viewer={viewer} />
            <Section title="What it is">
              <p className="text-sm text-text-primary">{k.description}</p>
              {k.jd.of > 0 && (
                <p className="mt-2 text-sm text-text-secondary">
                  {k.jd.count > 0 ? <>Asked for in <span className="font-semibold text-text-primary">{k.jd.count} of {k.jd.of}</span> {d.role.name} job postings we collected</> : <>Not named in the {k.jd.of} {d.role.name} postings we collected, but part of the role’s roadmap</>}
                  {k.jd.postings.length > 0 && <>: {k.jd.postings.map((p, i) => <span key={i}>{i ? ', ' : ''}<a href={p.link} target="_blank" rel="noreferrer noopener" className="text-accent-cyan hover:underline">{p.company}</a></span>)}</>}.
                </p>
              )}
            </Section>
            <Section title="What to learn">
              <ul className="space-y-1.5">
                {k.topics.map((t, i) => <li key={i} className="flex gap-2 text-sm text-text-primary"><span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent-cyan" aria-hidden="true" />{t}</li>)}
              </ul>
              {k.prerequisites.length > 0 && (
                <p className="mt-3 text-sm text-text-secondary">Learn first: {k.prerequisites.map((p, i) => <span key={p.id}>{i ? ', ' : ''}<span className={p.proven ? 'text-success' : 'text-text-primary'}>{p.name}{p.proven ? ' ✓' : ''}</span></span>)}</p>
              )}
              {k.roadmap_links.length > 0 && (
                <p className="mt-3 text-sm text-text-secondary">Free guides for each topic are on roadmap.sh: {k.roadmap_links.map((l, i) => <span key={l.url}>{i ? ', ' : ''}<a href={l.url} target="_blank" rel="noreferrer noopener" className="text-accent-cyan hover:underline">{l.name} roadmap ↗</a></span>)}. Open it and click the topics listed above.</p>
              )}
            </Section>
            <Section title="In your syllabus">
              <p className="mb-2"><SyllabusTag sy={sy} /></p>
              {sy.courses.length > 0 ? (
                <ul className="space-y-2">
                  {sy.courses.map((c, i) => (
                    <li key={i} className="rounded-lg bg-surface-2/70 p-2.5 text-sm">
                      <span className="font-medium text-text-primary">{c.code} {c.title}</span><span className="text-text-muted"> · Sem {c.semester}{c.elective ? ' · elective' : ''}</span>
                      {c.outcome && <span className="mt-0.5 block text-text-secondary">Course outcome: “{c.outcome}”</span>}
                    </li>
                  ))}
                </ul>
              ) : sy.state === 'not_published' ? (
                <p className="text-sm text-text-secondary">VTU hasn’t published this semester’s syllabus yet, so we can’t tell whether a course will teach it.</p>
              ) : (
                <p className="text-sm text-text-secondary">No course in your syllabus teaches this, so you’ll need to learn it on your own.</p>
              )}
              {sy.later.length > 0 && <p className="mt-2 text-sm text-text-secondary">Also comes up later in {sy.later.map((c) => `${c.code.split(' / ')[0]} (Sem ${c.semester})`).join(', ')}.</p>}
              {sy.courses.length > 0 && <p className="mt-2 text-xs text-text-muted">A course teaching it doesn’t prove you can do it, so it still needs proof.</p>}
              {viewer === 'student' && (() => {
                const inner = (
                  <>
                    <span><span className="block font-semibold text-text-primary">Semester {k.semester} courses, outcomes and CO–PO</span>
                      <span className="text-sm text-text-secondary">Course outcomes, Bloom’s levels and programme-outcome mapping for every course</span></span>
                    <span aria-hidden="true" className="text-xl text-accent-cyan">→</span>
                  </>
                )
                const cls = 'mt-4 flex w-full items-center justify-between gap-3 rounded-xl border border-accent-cyan/50 bg-accent-cyan/10 px-4 py-3 text-left hover:bg-accent-cyan/15'
                return <Link to={`/student/semester/${k.semester}${qs({ role: d.role.id })}#courses`} onClick={(e) => { if (onShowCourses?.(k)) e.preventDefault() }} className={cls}>{inner}</Link>
              })()}
            </Section>
            <Section title={viewer === 'student' ? 'Practise it and prove it' : 'Suggested practice'}>
              <p className="text-sm text-text-primary">{k.practice}</p>
              {viewer === 'student' && (
                <div className="mt-4">
                  {k.state === 'proven' ? null : d.can_submit ? (
                    <SubmitForm rid={d.id} onDone={reload} resubmit={k.state === 'changes'} />
                  ) : (
                    <p className="text-sm text-warning">⧗ Waiting for your mentor. You can send new proof if they ask for changes.</p>
                  )}
                </div>
              )}
            </Section>
            <Section title={viewer === 'student' ? 'What you’ve sent' : 'Submissions'}>
              <EvidenceHistory history={d.history} />
            </Section>
            <details className="border-t border-border-subtle pt-4 text-sm">
              <summary className="cursor-pointer text-text-secondary">How this skill was defined</summary>
              <div className="mt-2 space-y-2 text-text-secondary">
                <p>Placed in Semester {k.semester}: {sy.courses[0] ? 'the semester of the closest related course' : 'the year its roadmap stage fits'}. {d.validation_status === 'ai_inferred_pending_validation' ? 'This placement is AI-inferred and waiting for faculty validation.' : ''}</p>
                {d.roadmap_nodes.length > 0
                  ? <p>roadmap.sh topics: {d.roadmap_nodes.map((n) => `${n.roadmap}: ${n.label}${n.page ? ` (PDF p.${n.page})` : ''}`).join('; ')}.</p>
                  : <p>roadmap.sh has no roadmap for this role, so the team defined it from VTU syllabi and job postings.</p>}
              </div>
            </details>
            {viewer !== 'student' && studentId && <p className="text-xs text-text-muted">Viewing as {viewer}. Only the student can send proof; only the assigned mentor can approve it.</p>}

          </div>
        )
      }}
    </Async>
  )
}
