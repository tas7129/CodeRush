import { useSearchParams } from 'react-router-dom'
import { Select } from '../../components/ui'
import { useApi } from '../../lib/hooks'

/* Batch → branch → role filters kept in the URL so drill-downs and refreshes preserve context */
export function useFilters() {
  const [sp, setSp] = useSearchParams()
  const f = { batch: sp.get('batch') || '', branch: sp.get('branch') || '', role: sp.get('role') || '' }
  const set = (k, v) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }) }
  return [f, set]
}

export function Filters({ f, set, show = ['batch', 'branch', 'role'] }) {
  const q = useApi('/api/placement/filters')
  if (!q.data) return null
  const d = q.data
  return (
    <div className="flex flex-wrap items-end gap-3" role="group" aria-label="Filters">
      {show.includes('batch') && <Select label="Graduating batch" value={f.batch} onChange={(v) => set('batch', v)} options={[{ value: '', label: 'All batches' }, ...d.batches.map((b) => ({ value: String(b), label: `Batch ${b}` }))]} />}
      {show.includes('branch') && <Select label="Branch" value={f.branch} onChange={(v) => set('branch', v)} options={[{ value: '', label: 'All branches' }, ...d.branches.map((b) => ({ value: b, label: b }))]} />}
      {show.includes('role') && <Select label="Target job role" value={f.role} onChange={(v) => set('role', v)} options={[{ value: '', label: 'All roles' }, ...d.roles.map((r) => ({ value: r.id, label: r.name }))]} />}
    </div>
  )
}
