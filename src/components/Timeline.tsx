import { monthStrip, type Status } from '../data/derive.ts'
import type { Item } from '../data/index.ts'
import { rowsByCategory, type Row } from '../data/rows.ts'
import { TODAY } from '../data/today.ts'
import { dating, position, runs, spread, timelineMonths, type Dating } from '../data/track.ts'
import type { Event, Source } from '../data/types.ts'
import { num } from '../lib/captions.ts'
import { fmtDate, rowLabel, statusLabel, type Lang } from '../lib/i18n.ts'

export type Numbered = { event: Event; n: number }
/** Events oldest first, numbered. The numbers tie the marks on the timeline to the reports under it. */
export const numbered = (events: Event[]): Numbered[] => [...events].sort((a, b) => a.date.localeCompare(b.date)).map((event, i) => ({ event, n: i + 1 }))

const words = {
  en: { all: 'All areas', sources: 'Sources', official: 'Official', press: 'Press', community: 'Community', event: 'Report, explained below', earlier: 'earlier',
    note: { year: (y: string) => `Reported in ${y}, month unknown`, standing: (d: string) => `Not offered to Bangladesh when checked ${d}` } },
  bn: { all: 'সব ক্ষেত্র', sources: 'সূত্র', official: 'অফিশিয়াল', press: 'সংবাদ', community: 'কমিউনিটি', event: 'রিপোর্ট, নিচে বিস্তারিত', earlier: 'আগের',
    note: { year: (y: string) => `${y} সালের রিপোর্ট, মাস জানা যায়নি`, standing: (d: string) => `${d} যাচাইয়ের সময় বাংলাদেশে চালু ছিল না` } },
}

type Lane = { rows: Row[]; strip: Status[]; events: Numbered[]; dating: Dating }

/** Areas with the same reports share a lane: four identical degree rows say nothing one row doesn't. */
function lanesOf(item: Item, events: Numbered[], dates: string[], field?: Row): Lane[] {
  const lanes = new Map<string, Lane>()
  for (const row of rowsByCategory[item.category]) {
    if (field && row !== field) continue
    const own = events.filter(({ event }) => !event.rows.length || event.rows.includes(row))
    const key = own.map((e) => e.n).join()
    const lane = lanes.get(key)
    if (lane) lane.rows.push(row)
    else lanes.set(key, { rows: [row], strip: monthStrip(item, TODAY, dates.length, row), events: own, dating: dating(own.map((e) => e.event), dates[0] ?? TODAY) })
  }
  return [...lanes.values()]
}

const tierClass: Record<Source['tier'], string> = { official: 'official', press: 'press', community: 'community' }

/** Status by area over time, with each report pinned where it happened and every source dated underneath. */
export function Timeline({ item, field, lang }: { item: Item; field?: Row; lang: Lang }) {
  const w = words[lang]
  const events = numbered(item.events)
  if (!events.length) return null
  const dates = timelineMonths(item.events, TODAY)
  const lanes = lanesOf(item, events, dates, field)
  const every = rowsByCategory[item.category].length
  const years = dates.flatMap((d, k) => (k === 0 || d.endsWith('-01') ? [{ year: d.slice(0, 4), at: (k / dates.length) * 100 }] : [])).filter((y, k, all) => k !== 0 || !all[1] || all[1].at > 9)
  const sources = [...new Map(lanes.flatMap((l) => l.events).flatMap(({ event }) => event.sources).map((s) => [s.url, s])).values()].flatMap((s) => (s.date ? [{ ...s, date: s.date }] : []))
  const stack = new Map<number, number>()
  const marks = sources.sort((a, b) => a.date.localeCompare(b.date)).map((s) => {
    const at = position(s.date, dates), slot = Math.round(at / 2.4), level = stack.get(slot) ?? 0
    stack.set(slot, level + 1)
    return { s, at: slot * 2.4, level }
  })
  const deep = Math.max(1, ...stack.values())
  return (
    <figure className="tline">
      <div className="tline-years" aria-hidden="true"><span />{<div>{years.map((y) => <b key={y.year} style={{ left: `${y.at}%` }}>{num(Number(y.year), lang)}</b>)}</div>}</div>
      {lanes.map((lane) => {
        const at = lane.events.map(({ event }) => position(event.date, dates)), wide = spread(at, 3), narrow = spread(at, 7.4)
        const standing = lane.events.at(-1)?.event.date
        const name = lane.rows.length === every ? w.all : lane.rows.map((r) => rowLabel[lang][r]).join(', ')
        const note = lane.dating === 'year' ? w.note.year(num(Number(standing), lang)) : lane.dating === 'standing' ? w.note.standing(fmtDate(standing, lang)) : undefined
        return (
          <div key={name} className="lane">
            <b>{name}</b>
            <div className={note ? 'lane-bar noted' : 'lane-bar'}>
              {years.map((y) => y.at > 0 && <s key={y.year} style={{ left: `${y.at}%` }} />)}
              <span className="lane-runs" role="img" aria-label={runs(lane.strip).map((r) => `${fmtDate(dates[r.from], lang)}: ${statusLabel[lang][r.status]}`).join(', ')}>
                {note ? <i className={lane.strip.at(-1)} style={{ flexGrow: 1 }} /> : runs(lane.strip).map((r) => <i key={r.from} className={r.status} style={{ flexGrow: r.length }} />)}
              </span>
              {note && <span className="lane-note">{note}</span>}
              {lane.events.map(({ event, n }, k) => (
                <a key={n} href={`#report-${n}`} className="pin" style={{ '--at': `${wide[k]}%`, '--near': `${narrow[k]}%` } as React.CSSProperties} aria-label={`${num(n, lang)}. ${fmtDate(event.date, lang)}`}>{num(n, lang)}</a>
              ))}
            </div>
          </div>
        )
      })}
      {marks.length > 0 && (
        <div className="lane lane-src">
          <b>{w.sources}</b>
          <div className="lane-dots" style={{ height: 12 + deep * 11 }}>
            {marks.map(({ s, at, level }) => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className={tierClass[s.tier]} style={{ left: `${at}%`, bottom: 2 + level * 11 }} title={`${s.publisher} · ${fmtDate(s.date, lang)}`} aria-label={`${s.publisher}, ${fmtDate(s.date, lang)}`} />)}
          </div>
        </div>
      )}
      <figcaption>
        <span><i className="pin still">1</i>{w.event}</span>
        {(['official', 'press', 'community'] as const).filter((t) => sources.some((s) => s.tier === t)).map((t) => <span key={t}><i className={`src-dot ${t}`} />{w[t]}</span>)}
      </figcaption>
    </figure>
  )
}
