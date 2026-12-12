import { Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/app-shell/AppShell'
import { Loading } from './components/ui'
import { homeFor, useAuth } from './features/auth/auth'
import Login from './features/auth/Login'
import RoadmapPage from './features/student/RoadmapPage'
import SemesterPage from './features/student/SemesterPage'
import GapPage from './features/student/GapPage'
import StatsPage from './features/student/StatsPage'
import ProfilePage from './features/student/ProfilePage'
import EvidencePage from './features/student/EvidencePage'
import { MentorAcademics, MentorDashboard, MenteeDetail, ReviewDetail, ReviewQueue } from './features/mentor/MentorPages'
import AdminPipeline from './features/admin/AdminPipeline'
import { DepartmentGaps, DomainMapping, PlacementAcademics, PlacementDashboard } from './features/placement/PlacementViews'

// Route guards mirror the backend's role checks for navigation only; the API enforces access.
function Guard({ role, children }) {
  const { me } = useAuth()
  if (me === undefined) return <div className="mx-auto max-w-3xl p-8"><Loading /></div>
  if (!me) return <Navigate to="/login" replace />
  if (me.role !== role) return <Navigate to={homeFor(me.role)} replace />
  return children
}

export default function App() {
  const { me } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/student" element={<Guard role="student"><AppShell role="student" /></Guard>}>
        <Route index element={<RoadmapPage />} />
        <Route path="semester/:n" element={<SemesterPage />} />
        <Route path="gap/:rid" element={<GapPage />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path="evidence" element={<EvidencePage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
      <Route path="/mentor" element={<Guard role="mentor"><AppShell role="mentor" /></Guard>}>
        <Route index element={<MentorDashboard />} />
        <Route path="reviews" element={<ReviewQueue />} />
        <Route path="review/:eid" element={<ReviewDetail />} />
        <Route path="students/:id" element={<MenteeDetail />} />
        <Route path="academics" element={<MentorAcademics />} />
      </Route>
      <Route path="/placement" element={<Guard role="placement"><AppShell role="placement" /></Guard>}>
        <Route index element={<PlacementDashboard />} />
        <Route path="gaps" element={<DepartmentGaps />} />
        <Route path="domains" element={<DomainMapping />} />
        <Route path="academics" element={<PlacementAcademics />} />
        <Route path="students/:id" element={<MenteeDetail back="/placement" backLabel="Placement dashboard" viewer="placement" />} />
      </Route>
      <Route path="/admin" element={<Guard role="admin"><AppShell role="admin" /></Guard>}>
        <Route index element={<AdminPipeline />} />
      </Route>
      <Route path="*" element={me === undefined ? <Loading /> : <Navigate to={me ? homeFor(me.role) : '/login'} replace />} />
    </Routes>
  )
}
