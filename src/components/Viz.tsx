import type { Status } from '../data/derive.ts'
import { statuses } from '../data/explorer.ts'

/** One dot per place, worst first. `counts` per status. */
export function Waffle({ counts, label }: { counts: Partial<Record<Status, number>>; label: string }) {
  const total = Object.values(counts).reduce((a,b) => a+b, 0)
  const columns = Math.max(1, Math.ceil(Math.sqrt(total * 3.4)))
  return (
    <div className="waffle" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }} role="img" aria-label={label}>
      {statuses.flatMap((s) => Array.from({ length: counts[s] ?? 0 }, (_, i) => <i key={`${s}${i}`} className={s} />))}
    </div>
  )
}

/** Proportional bar of statuses, for category counts. */
export function Bar({ counts, label }: { counts: Partial<Record<Status, number>>; label?: string }) {
  return (
    <div className="bar" role={label ? 'img' : undefined} aria-label={label}>
      {statuses.filter((s) => counts[s]).map((s) => <i key={s} className={s} style={{ flex: counts[s] }} />)}
    </div>
  )
}
