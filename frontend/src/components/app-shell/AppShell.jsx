import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/auth'
import { cx } from '../ui'

const NAV = {
  student: [['/student', 'Roadmap', true], ['/student/stats', 'Statistics'], ['/student/evidence', 'My evidence'], ['/student/profile', 'Profile & roles']],
  mentor: [['/mentor', 'Mentees', true], ['/mentor/reviews', 'Evidence review'], ['/mentor/academics', 'Academic records']],
  placement: [['/placement', 'Dashboard', true], ['/placement/academics', 'Academic records'], ['/placement/domains', 'Domain mapping'],
    ['/placement/gaps', 'Department gaps']],
  admin: [['/admin', 'AI pipeline', true]],
}
const ROLE_LABEL = { student: 'Student', mentor: 'Faculty Mentor', placement: 'Placement Cell', admin: 'Pipeline demo' }

export default function AppShell({ role }) {
  const { me, logout } = useAuth()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const items = NAV[role]
  const student = role === 'student'
  return (
    <div className={cx('min-h-screen', student ? 'space-bg' : 'bg-canvas')}>
      {student && <div className="starfield pointer-events-none fixed inset-0 opacity-50" aria-hidden="true" />}
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-surface-2 focus:px-3 focus:py-2">Skip to content</a>
      <header className={cx('sticky top-0 z-30 border-b backdrop-blur', student ? 'border-accent-cyan/15 bg-[#050911cc]' : 'border-border-subtle bg-canvas/90')}>
        <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-4 px-4 lg:px-6">
          <NavLink to={items[0][0]} className="font-display text-lg font-semibold tracking-tight">Curriculum<span className="text-accent-cyan">Lens</span></NavLink>
          <span className="hidden rounded-md border border-border-subtle px-2 py-0.5 text-[11px] font-medium text-text-secondary sm:inline">{ROLE_LABEL[role]}</span>
          <nav aria-label="Main" className="ml-4 hidden items-center gap-1 lg:flex">
            {items.map(([to, label, end]) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('rounded-md px-3 py-1.5 text-sm transition-colors', isActive ? 'bg-surface-3 text-text-primary' : 'text-text-secondary hover:text-text-primary')}>{label}</NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden max-w-[180px] truncate text-sm text-text-secondary md:inline">{me?.name}</span>
            <button onClick={async () => { await logout(); nav('/login') }} className="hidden rounded-md px-2.5 py-1.5 text-sm text-text-secondary hover:bg-surface-2 hover:text-text-primary sm:inline-block">Sign out</button>
            <button className="rounded-md p-2 text-text-secondary hover:bg-surface-2 lg:hidden" aria-expanded={open} aria-controls="mnav" aria-label="Menu" onClick={() => setOpen((o) => !o)}>
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </button>
          </div>
        </div>
        {open && (
          <nav id="mnav" aria-label="Main" className="border-t border-border-subtle px-4 py-2 lg:hidden">
            {items.map(([to, label, end]) => (
              <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)} className={({ isActive }) => cx('block rounded-md px-3 py-2.5 text-sm', isActive ? 'bg-surface-3' : 'text-text-secondary')}>{label}</NavLink>
            ))}
            <button onClick={async () => { await logout(); nav('/login') }} className="block w-full rounded-md px-3 py-2.5 text-left text-sm text-text-secondary sm:hidden">Sign out</button>
          </nav>
        )}
      </header>
      <main id="main" className="relative mx-auto max-w-[1440px] px-4 py-6 lg:px-6 lg:py-8">
        <Outlet />
      </main>
    </div>
  )
}
