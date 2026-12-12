import { Link } from 'react-router-dom'
import { Async, DataTable, EmptyState, PageHeader, StatusBadge } from '../../components/ui'
import { useApi } from '../../lib/hooks'

export default function EvidencePage() {
  const q = useApi('/api/student/evidence')
  return (
    <Async q={q}>
      {(rows) => (
        <div className="fade-in">
          <PageHeader eyebrow="Evidence" title="My submissions" description="Everything you have submitted and where it stands. Only approved proof counts as a verified skill." />
          {!rows.length ? <EmptyState title="Nothing submitted yet">Open a gap from your roadmap to submit a document, repository or project link.</EmptyState> : (
            <DataTable caption="My evidence submissions" rows={rows} columns={[
              { key: 'req', label: 'Requirement', sortValue: (r) => r.requirement.name, render: (r) => <Link className="text-accent-cyan hover:underline" to={`/student/gap/${r.requirement.id}`}>{r.requirement.name}</Link> },
              { key: 'role', label: 'Role', sortValue: (r) => r.requirement.role, render: (r) => r.requirement.role },
              { key: 'kind', label: 'Proof', render: (r) => r.kind === 'document' ? r.filename : <a href={r.url} target="_blank" rel="noreferrer noopener" className="break-all text-text-secondary hover:underline">{r.url}</a> },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              { key: 'submitted_at', label: 'Submitted', render: (r) => new Date(r.submitted_at).toLocaleDateString() },
              { key: 'fb', label: 'Latest feedback', sortable: false, render: (r) => r.reviews[0]?.feedback || <span className="text-text-muted">—</span> },
            ]} />
          )}
        </div>
      )}
    </Async>
  )
}
