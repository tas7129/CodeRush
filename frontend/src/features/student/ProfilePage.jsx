import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Async, Button, Field, PageHeader, Panel, Tag, cx, inputCls, useToast } from '../../components/ui'
import { api } from '../../lib/api'
import { useApi } from '../../lib/hooks'
import { useAuth } from '../auth/auth'

function Details({ p, onSaved }) {
  const [f, setF] = useState({ full_name: p.full_name, email: p.email, phone: p.phone })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErrors({})
    try { await api('/api/student/profile', { method: 'PUT', body: f }); toast('Details saved.', 'success'); onSaved() }
    catch (x) { setErrors(x.data?.errors || {}); toast(x.message, 'error') } finally { setBusy(false) }
  }
  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <Field label="Full name" id="fn" error={errors.full_name}><input id="fn" className={inputCls} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} autoComplete="name" required /></Field>
      <Field label="Email" id="em" error={errors.email}><input id="em" type="email" className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" required /></Field>
      <Field label="Phone (optional)" id="ph" error={errors.phone}><input id="ph" type="tel" className={inputCls} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} autoComplete="tel" /></Field>
      <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border-subtle bg-surface-2/50 p-3 text-sm">
        {[['USN', p.usn], ['Programme', p.programme_name], ['Batch', `${p.admission_year}–${p.graduation_batch}`], ['Semester', p.current_semester], ['VTU scheme', p.scheme], ['Mentor', p.mentor || 'Not assigned']].map(([k, v]) => (
          <div key={k}><dt className="text-xs text-text-muted">{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      <p className="text-xs text-text-muted">Programme, batch and semester come from institutional records.</p>
      <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save details'}</Button>
    </form>
  )
}

function RolePicker({ current, onSaved }) {
  const roles = useApi('/api/roles')
  const [sel, setSel] = useState(current.map((r) => r.id))
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  useEffect(() => setSel(current.map((r) => r.id)), [current])
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 3 ? s : [...s, id]))
  const save = async () => {
    setBusy(true)
    try {
      const d = await api('/api/student/roles', { method: 'PUT', body: { roles: sel } })
      toast(`Roles updated. Your roadmap now shows these roles; your ${d.verified_skills_retained} verified skill(s) are kept.`, 'success'); onSaved()
    } catch (x) { toast(x.message, 'error') } finally { setBusy(false) }
  }
  const changed = sel.join() !== current.map((r) => r.id).join()
  return (
    <Async q={roles}>
      {(list) => (
        <div>
          <p className="mb-3 text-sm text-text-secondary"><span className="tabular font-semibold text-text-primary">{sel.length} of 3</span> selected. Changing roles updates your roadmap and gap analysis; verified skills stay with you and count wherever the same skill appears.</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {list.map((r) => {
              const on = sel.includes(r.id)
              const full = !on && sel.length >= 3
              return (
                <li key={r.id}>
                  <button type="button" onClick={() => toggle(r.id)} aria-pressed={on} disabled={full}
                    className={cx('w-full rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45',
                      on ? 'border-accent-cyan bg-accent-cyan/10' : 'border-border-subtle bg-surface-2/50 hover:bg-surface-2')}>
                    <span className="flex items-center justify-between gap-2"><span className="font-medium">{r.name}</span><span aria-hidden="true" className={on ? 'text-accent-cyan' : 'text-text-muted'}>{on ? `✓ ${sel.indexOf(r.id) + 1}` : '+'}</span></span>
                    <span className="mt-1 flex flex-wrap gap-1"><Tag>{r.requirement_count} requirements</Tag><Tag>{r.job_descriptions} job descriptions</Tag></span>
                  </button>
                </li>
              )
            })}
          </ul>
          <Button className="mt-4" onClick={save} disabled={busy || !changed || sel.length === 0}>{busy ? 'Saving…' : 'Save roles'}</Button>
        </div>
      )}
    </Async>
  )
}

export default function ProfilePage() {
  const q = useApi('/api/student/profile')
  const { refresh } = useAuth()
  const nav = useNavigate()
  return (
    <Async q={q}>
      {(p) => (
        <div className="fade-in">
          <PageHeader eyebrow="Profile" title="Your details and career roles" description="Only you and your assigned mentor can see your profile. The Placement Cell sees readiness and gaps across all students, and that access is logged.">
            {p.profile_complete && p.roles.length > 0 && <Button variant="secondary" onClick={() => nav('/student')}>Go to roadmap</Button>}
          </PageHeader>
          <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
            <Panel title="Personal details"><Details p={p} onSaved={() => { q.reload(); refresh() }} /></Panel>
            <Panel title="Preferred career roles (up to three)"><RolePicker current={p.roles} onSaved={q.reload} /></Panel>
          </div>
        </div>
      )}
    </Async>
  )
}
