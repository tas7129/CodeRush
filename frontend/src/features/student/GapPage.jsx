import { Navigate, useParams, useSearchParams } from 'react-router-dom'

/* Old deep links (/student/gap/<id>) now open the skill panel on the roadmap. */
export default function GapPage() {
  const { rid } = useParams()
  const [sp] = useSearchParams()
  const n = new URLSearchParams()
  if (sp.get('role')) n.set('role', sp.get('role'))
  n.set('skill', rid)
  return <Navigate to={`/student?${n}`} replace />
}
