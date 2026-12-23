import type { Status } from '../data/derive.ts'
import type { TrendPoint } from '../data/index.ts'
import { monthName, type Lang } from '../lib/i18n.ts'
import { num } from '../lib/captions.ts'

// The pictures of the data (DESIGN.md, v14): the waffle of every place, the month ribbon of new bans,
// the proportional bar per category and the big month strip on entries. WorldMap lives in WorldMap.tsx
// so pages without a map never download world.json.

const order: Status[] = ['shut', 'disputed', 'restricted', 'unclear', 'reopened', 'none']

/** One dot per place, worst first. `counts` per status. */
export function Waffle({ counts, label }: { counts: Partial<Record<Status, number>>; label: string }) {
  return (
    <div className="waffle" role="img" aria-label={label}>
      {order.flatMap((s) => Array.from({ length: counts[s] ?? 0 }, (_, i) => <i key={`${s}${i}`} className={s} />))}
    </div>
  )
}

/** Proportional bar of statuses, for category counts. */
export function Bar({ counts, label }: { counts: Partial<Record<Status, number>>; label?: string }) {
  return (
    <div className="bar" role={label ? 'img' : undefined} aria-label={label}>
      {order.filter((s) => counts[s]).map((s) => <i key={s} className={s} style={{ flex: counts[s] }} />)}
    </div>
  )
}

/** Legend for the waffle and bars: a swatch and a count per status. */
export function Legend({ items }: { items: [Status, string][] }) {
  return (
    <p className="lab legend">
      {items.map(([s, text]) => <span key={s}><i className={s} />{text}</span>)}
    </p>
  )
}

/** New bans per month as stacked dots (one dot per `per` places), reopenings as a green dot, the count under each. */
export function Ribbon({ data, lang, per = 3 }: { data: TrendPoint[]; lang: Lang; per?: number }) {
  const peak = Math.max(...data.map((d) => d.bans))
  const last = data.at(-1)!
  const first = data[0]!
  return (
    <div className="ribbon" role="img" aria-label={`New bans per month: ${data.map((d) => `${monthName(Number(d.month.slice(5)), lang)} ${d.bans}`).join(', ')}. ${last.closed} closed now, ${first.closed} a year ago.`}>
      {data.map((d) => (
        <div key={d.month} className="col">
          <div className="dots">
            {Array.from({ length: Math.min(12, Math.ceil(d.bans / per)) }, (_, i) => <i key={i} />)}
            {d.reopened > 0 && <i className="ok" />}
          </div>
          <b className={`an${d.bans === peak && peak > 0 ? ' peak' : ''}`}>{d.bans ? num(d.bans, lang) : ''}</b>
          <span className="lab">{monthName(Number(d.month.slice(5)), lang)}</span>
        </div>
      ))}
    </div>
  )
}

/** The entry's 13 months as tall blocks with a month letter under each. */
export function BigStrip({ strip, months, label }: { strip: Status[]; months: string[]; label: string }) {
  return (
    <div className="bigstrip" role="img" aria-label={label}>
      {strip.map((s, i) => <i key={i} className={s}><span>{monthName(Number(months[i]!.slice(5)))[0]}</span></i>)}
    </div>
  )
}
