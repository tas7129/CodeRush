import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react'

const cx = (...a) => a.filter(Boolean).join(' ')
export { cx }

export function Button({ variant = 'primary', size = 'md', className, ...p }) {
  const v = {
    primary: 'bg-accent-cyan text-canvas hover:bg-[#7fe3f8] font-semibold',
    secondary: 'bg-surface-2 text-text-primary border border-border-subtle hover:bg-surface-3',
    ghost: 'text-text-secondary hover:text-text-primary hover:bg-surface-2',
    danger: 'bg-danger/15 text-danger border border-danger/40 hover:bg-danger/25',
    success: 'bg-success text-canvas hover:brightness-110 font-semibold',
  }[variant]
  const s = { sm: 'h-8 px-3 text-[13px]', md: 'h-10 px-4 text-sm', lg: 'h-12 px-5 text-[15px]' }[size]
  return <button className={cx('inline-flex items-center justify-center gap-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed', v, s, className)} {...p} />
}

export function Panel({ title, action, children, className, as: Tag = 'section', bodyClass }) {
  return (
    <Tag className={cx('rounded-[10px] border border-border-subtle bg-surface-1', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-3">
          {title && <h2 className="text-[15px] font-semibold text-text-primary">{title}</h2>}
          {action}
        </header>
      )}
      <div className={cx('p-4', bodyClass)}>{children}</div>
    </Tag>
  )
}

export function PageHeader({ title, description, children, eyebrow }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-xs font-medium uppercase tracking-[0.12em] text-accent-cyan">{eyebrow}</p>}
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">{title}</h1>
        {description && <p className="mt-1.5 max-w-3xl text-[15px] text-text-secondary">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

/* Status language (DESIGN.md §3.3). Every status has an icon + text, never colour alone. */
const STATUS = {
  covered: ['Curriculum covered', 'text-accent-blue border-accent-blue/40 bg-accent-blue/10', '◆'],
  elective_only: ['Elective-dependent', 'text-accent-violet border-accent-violet/40 bg-accent-violet/10', '◇'],
  partial: ['Partial / uncertain', 'text-warning border-warning/40 bg-warning/10', '◐'],
  gap: ['Gap', 'text-danger border-danger/45 bg-danger/10', '○'],
  not_published: ['Syllabus not published', 'text-text-muted border-border-subtle bg-surface-2', '∅'],
  none: ['No evidence yet', 'text-text-muted border-border-subtle bg-surface-2', '·'],
  submitted: ['Evidence submitted', 'text-warning border-warning/40 bg-warning/10', '↑'],
  awaiting_review: ['Awaiting review', 'text-warning border-warning/40 bg-warning/10', '⧗'],
  revision_requested: ['Revision requested', 'text-danger border-danger/45 bg-danger/10', '↺'],
  verified: ['Verified', 'text-success border-success/45 bg-success/10', '✓'],
  approve: ['Approved', 'text-success border-success/45 bg-success/10', '✓'],
  request_changes: ['Revision requested', 'text-danger border-danger/45 bg-danger/10', '↺'],
  passed: ['Pass', 'text-success border-success/45 bg-success/10', '✓'],
  failed: ['Fail', 'text-danger border-danger/45 bg-danger/10', '✕'],
}
export function StatusBadge({ status, label, className, size = 'md' }) {
  const [text, cls, icon] = STATUS[status] || [status, 'text-text-secondary border-border-subtle bg-surface-2', '•']
  return (
    <span className={cx('inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border font-medium', size === 'sm' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs', cls, className)}>
      <span aria-hidden="true">{icon}</span>{label || text}
    </span>
  )
}
export const statusText = (s) => (STATUS[s] || [s])[0]

export function Tag({ children, className, title }) {
  return <span title={title} className={cx('inline-flex items-center rounded-md border border-border-subtle bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-text-secondary', className)}>{children}</span>
}

export function SampleBadge({ className }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-md border border-warning/40 bg-warning/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-warning', className)}
      title="Synthetic sample data for development. Not institutional records.">
      Sample data
    </span>
  )
}

export function Loading({ label = 'Loading…', rows = 3 }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-surface-2" style={{ opacity: 1 - i * 0.2 }} />)}
    </div>
  )
}

export function ErrorState({ error, onRetry }) {
  return (
    <div role="alert" className="rounded-[10px] border border-danger/40 bg-danger/5 p-5">
      <p className="font-semibold text-danger">{error?.status === 404 ? 'Not found' : error?.status === 403 ? 'Not available to your role' : 'Something went wrong'}</p>
      <p className="mt-1 text-sm text-text-secondary">{error?.message || String(error)}</p>
      {onRetry && ![403, 404].includes(error?.status) && <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>Try again</Button>}
    </div>
  )
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="rounded-[10px] border border-dashed border-border-subtle p-8 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mx-auto mt-1.5 max-w-lg text-sm text-text-secondary">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Async({ q, children, rows }) {
  if (q.loading && !q.data) return <Loading rows={rows} />
  if (q.error) return <ErrorState error={q.error} onRetry={q.reload} />
  if (!q.data) return null
  return children(q.data)
}

export function Select({ label, value, onChange, options, className, hideLabel }) {
  const id = useId()
  return (
    <label htmlFor={id} className={cx('flex flex-col gap-1 text-xs font-medium text-text-secondary', className)}>
      <span className={hideLabel ? 'sr-only' : ''}>{label}</span>
      <select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-lg border border-border-subtle bg-surface-2 px-2.5 text-sm text-text-primary focus:border-accent-cyan">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}

export function Field({ label, error, hint, children, id }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-text-primary">{label}</label>
      {children}
      {hint && !error && <p className="text-xs text-text-muted">{hint}</p>}
      {error && <p className="text-xs font-medium text-danger" role="alert">⚠ {error}</p>}
    </div>
  )
}
export const inputCls = 'h-10 w-full rounded-lg border border-border-subtle bg-surface-2 px-3 text-sm text-text-primary placeholder:text-text-muted focus:border-accent-cyan focus:outline-none focus-visible:outline-2'

export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-lg border border-border-subtle bg-surface-1 p-1">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
          className={cx('h-8 rounded-md px-3 text-[13px] font-medium transition-colors', value === t.value ? 'bg-surface-3 text-text-primary' : 'text-text-secondary hover:text-text-primary')}>
          {t.label}
        </button>
      ))}
    </div>
  )
}

/* Sortable, scrollable semantic table */
export function DataTable({ columns, rows, rowKey = 'id', caption, empty = 'No rows', dense, onRowClick, maxHeight }) {
  const [sort, setSort] = useState(null)
  const sorted = useMemo(() => {
    if (!sort) return rows
    const col = columns.find((c) => c.key === sort.key)
    const val = col.sortValue || ((r) => r[col.key])
    return [...rows].sort((a, b) => {
      const x = val(a), y = val(b)
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true })
      return sort.dir === 'asc' ? r : -r
    })
  }, [rows, sort, columns])
  if (!rows.length) return <EmptyState title={empty} />
  return (
    <div className="overflow-auto rounded-[10px] border border-border-subtle" style={{ maxHeight }}>
      <table className="w-full border-collapse text-left text-[13px]">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="sticky top-0 z-10 bg-surface-2">
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cx('border-b border-border-subtle px-3 py-2.5 text-xs font-semibold text-text-secondary', c.className)}
                aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                {c.sortable === false ? c.label : (
                  <button className="inline-flex items-center gap-1 hover:text-text-primary" onClick={() => setSort((s) => ({ key: c.key, dir: s?.key === c.key && s.dir === 'asc' ? 'desc' : 'asc' }))}>
                    {c.label}<span aria-hidden="true" className="text-text-muted">{sort?.key === c.key ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
                  </button>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r[rowKey]} onClick={onRowClick ? () => onRowClick(r) : undefined}
              className={cx('border-b border-border-subtle/60 bg-surface-1 last:border-0', onRowClick && 'cursor-pointer hover:bg-surface-2')}>
              {columns.map((c) => <td key={c.key} className={cx(dense ? 'px-3 py-1.5' : 'px-3 py-2.5', 'align-top text-text-primary', c.className)}>{c.render ? c.render(r) : r[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Stat({ label, value, sub, className }) {
  return (
    <div className={cx('rounded-[10px] border border-border-subtle bg-surface-1 p-4', className)}>
      <p className="text-xs font-medium text-text-secondary">{label}</p>
      <p className="tabular mt-1 text-[28px] font-semibold leading-none">{value}</p>
      {sub && <p className="mt-1.5 text-xs text-text-muted">{sub}</p>}
    </div>
  )
}

/* Confirmation dialog for actions that change verified status */
export function ConfirmDialog({ open, title, children, confirmLabel, onConfirm, onCancel, variant = 'primary', busy }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onCancel() }} aria-labelledby="dlg-title"
      className="m-auto w-[min(92vw,480px)] rounded-xl border border-border-subtle bg-surface-1 p-0 text-text-primary backdrop:bg-black/70">
      <div className="p-5">
        <h2 id="dlg-title" className="text-lg font-semibold">{title}</h2>
        <div className="mt-2 text-sm text-text-secondary">{children}</div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
          <Button variant={variant} onClick={onConfirm} disabled={busy}>{busy ? 'Saving…' : confirmLabel}</Button>
        </div>
      </div>
    </dialog>
  )
}

/* Toasts */
const ToastCtx = createContext(() => {})
export function ToastProvider({ children }) {
  const [items, set] = useState([])
  const push = useCallback((text, kind = 'info') => {
    const id = Math.random()
    set((x) => [...x, { id, text, kind }])
    setTimeout(() => set((x) => x.filter((i) => i.id !== id)), 4500)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(92vw,380px)] flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} className={cx('fade-in pointer-events-auto rounded-lg border px-4 py-3 text-sm shadow-lg',
            t.kind === 'error' ? 'border-danger/50 bg-[#2a1116] text-danger' : t.kind === 'success' ? 'border-success/50 bg-[#0f2a22] text-success' : 'border-border-subtle bg-surface-2')}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
export const useToast = () => useContext(ToastCtx)

export const LEVEL_LABEL = { fundamentals: 'Fundamentals', intermediate: 'Intermediate', advanced: 'Advanced', specialisation: 'Specialisation (Sem 7)' }


/* Right-hand side panel built on <dialog>: Esc and the backdrop close it, focus is kept inside while open */
export function Drawer({ open, onClose, title, subtitle, children, width = 'w-[min(560px,100vw)]' }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="drawer" onClose={onClose} onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }} aria-label={typeof title === 'string' ? title : undefined}>
      {open && (
        <div className={cx('drawer-panel flex h-full flex-col border-l border-border-subtle bg-canvas/95 shadow-2xl backdrop-blur', width)}>
          <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-5 py-4">
            <div className="min-w-0">
              {subtitle && <p className="text-xs font-medium uppercase tracking-wider text-accent-cyan">{subtitle}</p>}
              <h2 className="font-display text-xl font-semibold text-text-primary">{title}</h2>
            </div>
            <button onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border-subtle text-text-secondary hover:text-text-primary" aria-label="Close panel">✕</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
        </div>
      )}
    </dialog>
  )
}
