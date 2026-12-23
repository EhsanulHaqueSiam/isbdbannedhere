import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import type { MapDot, PlaceMap } from '../data/atlas.ts'
import { isLimited, months, type Status } from '../data/derive.ts'
import { distribution, statuses } from '../data/explorer.ts'
import { rowsByCategory, type Category, type Row } from '../data/rows.ts'
import { TODAY } from '../data/today.ts'
import { decode, runs, SPAN, trackFor, wave, type Track, type WaveMonth } from '../data/track.ts'
import { num } from '../lib/captions.ts'
import { fmtDate, monthName, rowLabel, statusLabel, type Lang } from '../lib/i18n.ts'
import { langParam } from '../lib/lang.ts'
import '../atlas.css'
import { Glyph, Mark, Shape } from './ui.tsx'

// The charts every subpage is built from. One mark per status everywhere: square shut, triangle restricted, dashed ring
// unclear, diamond disputed, disc reopened, thin ring no reports.

/** Params for an entry link, from its "/universities/coventry" path. */
export function entryParams(href: string, lang: Lang) {
  const [, category = '', id = ''] = href.split('/')
  return { lang: langParam(lang), category, id }
}
export const nameIn = (i: { name: string; nameBn?: string }, lang: Lang) => (lang === 'bn' && i.nameBn) || i.name

export function State({ status, lang, size = 14 }: { status: Status; lang: Lang; size?: number }) {
  return <span className="state"><Glyph status={status} size={size} />{statusLabel[lang][status]}</span>
}

/** Counts per status with their marks: the key for every chart on the page. */
export function Legend({ list, lang }: { list: Status[]; lang: Lang }) {
  const counts = distribution(list.map((status) => ({ status })))
  return (
    <ul className="legend">
      {statuses.filter((s) => counts[s]).map((s) => <li key={s}><Glyph status={s} /><b>{num(counts[s], lang)}</b> {statusLabel[lang][s]}</li>)}
    </ul>
  )
}

/** One mark per place, worst first. `me` rings one of them. */
export function Dots({ list, lang, size = 15, me }: { list: Status[]; lang: Lang; size?: number; me?: number }) {
  const counts = distribution(list.map((status) => ({ status })))
  const label = statuses.filter((s) => counts[s]).map((s) => `${num(counts[s], lang)} ${statusLabel[lang][s]}`).join(', ')
  return (
    <span className="dots" role="img" aria-label={label}>
      {list.map((s, i) => <span key={i} className={i === me ? 'me' : undefined}><Glyph status={s} size={size} /></span>)}
    </span>
  )
}

const stripWords = {
  en: { year: (d: string) => `${d}, month not reported`, standing: 'Not offered to Bangladesh', none: 'No reports' },
  bn: { year: (d: string) => `${d}, মাস জানা যায়নি`, standing: 'বাংলাদেশে চালু নেই', none: 'রিপোর্ট নেই' },
}

/** A place's last 18 months as one bar. Says so in words when the reports give no month. */
export function Strip({ track, row, since, lang }: { track: Track; row?: Row; since?: string; lang: Lang }) {
  const strip = decode(trackFor(track, row))
  if (strip.every((s) => s === 'none')) return <span className="strip-note">{stripWords[lang].none}</span>
  if (track.dating === 'standing') return <span className="strip-note">{stripWords[lang].standing}</span>
  if (track.dating === 'year') return <span className="strip-note">{stripWords[lang].year(fmtDate(since, lang))}</span>
  const dates = months(TODAY, strip.length)
  const label = runs(strip).map((r) => `${fmtDate(dates[r.from], lang)}: ${statusLabel[lang][r.status]}`).join(', ')
  return (
    <span className="strip" role="img" aria-label={label} title={label}>
      {runs(strip).map((r) => <i key={r.from} className={r.status} style={{ flexGrow: r.length }} />)}
    </span>
  )
}

type Listed = { href: string; category: Category; name: string; nameBn?: string; domain?: string; country?: string; city?: string; sources: number; since?: string; status: Status; access: Partial<Record<Row, Status>> }

const listWords = {
  en: { place: 'Place', now: 'Now', sources: 'Sources', status: 'Status' },
  bn: { place: 'জায়গা', now: 'এখন', sources: 'সূত্র', status: 'অবস্থা' },
}
/** Short column heads for the four marks. */
const short: Record<Lang, Partial<Record<Row, string>>> = {
  en: { bachelors: 'BA', masters: 'MA', research: 'Res', signup: 'Join', getpaid: 'Earn', medical: 'Med', publish: 'Pub', attend: 'Go', fund: 'Fund', student: 'Study', settle: 'Live' },
  bn: { bachelors: 'স্না', masters: 'মা', phd: 'পিএ', research: 'গবে', signup: 'যোগ', pay: 'পে', getpaid: 'আয়', jobs: 'চাক', visit: 'ভ্রম', medical: 'চিকি', study: 'পড়া', publish: 'প্রকা', attend: 'যাও', fund: 'অনু', entry: 'প্রবে', transit: 'ট্রা', book: 'বুক', student: 'পড়া', settle: 'বাস' },
}

export function ListHead({ category, lang }: { category: Category; lang: Lang }) {
  const w = listWords[lang]
  return (
    <div className="prow prow-head" aria-hidden="true">
      <span>{w.place}</span>
      <span className="prow-areas">{rowsByCategory[category].map((r) => <span key={r}>{short[lang][r] ?? rowLabel[lang][r]}</span>)}</span>
      <span className="prow-span"><span>{fmtDate(months(TODAY, SPAN)[0], lang)}</span><span>{w.now}</span></span>
      <span className="prow-src">{w.sources}</span>
      <span>{w.status}</span>
    </div>
  )
}

/** A list row that is also a chart: what is affected, for how long, on how many sources. */
export function PlaceRow({ i, track, field, status, name, context, lang }: { i: Listed; track: Track; field?: Row; status: Status; name?: string; context?: string; lang: Lang }) {
  const title = name ?? nameIn(i, lang)
  const areas = rowsByCategory[i.category]
  return (
    <Link to="/{-$lang}/$category/$id" params={entryParams(i.href, lang)} search={{ field }} className="prow">
      <span className="prow-name"><Mark domain={i.domain} country={i.country} size={30} title={title} /><span><b>{title}</b>{context && <small>{context}</small>}</span></span>
      <span className="prow-areas" role="img" aria-label={areas.map((r) => `${rowLabel[lang][r]}: ${statusLabel[lang][i.access[r] ?? 'none']}`).join(', ')}>
        {areas.map((r) => <span key={r} className={field && field !== r ? 'dim' : undefined}><Glyph status={i.access[r] ?? 'none'} size={15} /></span>)}
      </span>
      <Strip track={track} row={field} since={i.since} lang={lang} />
      <span className="prow-src">{i.sources ? num(i.sources, lang) : ''}</span>
      <State status={status} lang={lang} />
    </Link>
  )
}

/** Marks on a country outline or on the world. Hover names a mark; the list below carries the same places as text. */
export function MapMarks({ map, statusOf, lang }: { map: PlaceMap; statusOf: (dot: MapDot) => Status | 'dim' | null; lang: Lang }) {
  const [hit, setHit] = useState<string>()
  const dots = map.dots.flatMap((dot) => {
    const status = statusOf(dot)
    return status ? [{ dot, status }] : []
  })
  const over = dots.find(({ dot }) => dot.href === hit)?.dot
  return (
    <>
      {map.labels.map((l) => (
        <g key={l.text} className="map-label">
          {l.from && <line x1={l.from[0]} y1={l.from[1]} x2={l.x + (l.end ? 3 : -3)} y2={l.y - 5} />}
          <text x={l.x} y={l.y} textAnchor={l.end ? 'end' : 'start'}>{l.text}{l.count > 1 && <tspan> {num(l.count, lang)}</tspan>}</text>
        </g>
      ))}
      {dots.map(({ dot, status }) => (
        <Link key={dot.href} to="/{-$lang}/$category/$id" params={entryParams(dot.href, lang)} tabIndex={-1} className={status === 'dim' ? 'map-dot dim' : 'map-dot'}
          onPointerEnter={() => setHit(dot.href)} onPointerLeave={() => setHit(undefined)}>
          <circle className="map-hit" cx={dot.x} cy={dot.y} r={map.r + 4} />
          <Shape status={status === 'dim' ? dot.status : status} x={dot.x} y={dot.y} r={map.r} />
        </Link>
      ))}
      {over && <Tip x={over.x} y={over.y - map.r - 8} w={map.w} text={`${nameIn(over, lang)} · ${statusLabel[lang][over.status]}`} />}
    </>
  )
}

/** Name tag above a mark, kept inside the drawing. */
export function Tip({ x, y, w, text }: { x: number; y: number; w: number; text: string }) {
  const width = text.length * 7 + 18, left = Math.min(Math.max(x - width / 2, 2), w - width - 2), top = Math.max(y - 26, 2)
  return (
    <g className="map-tip" aria-hidden="true">
      <rect x={left} y={top} width={width} height="26" rx="3" />
      <text x={left + width / 2} y={top + 17.5} textAnchor="middle">{text}</text>
    </g>
  )
}

/** A country with a mark for each place in it. */
export function CountryMap({ map, title, statusOf = (d) => d.status, lang, bare }: { map: PlaceMap; title: string; statusOf?: (dot: MapDot) => Status | 'dim' | null; lang: Lang; bare?: boolean }) {
  return (
    <svg className={bare ? 'cmap bare' : 'cmap'} viewBox={`0 0 ${map.w} ${map.h}`} role="img" aria-label={title}>
      <path className="land" d={map.d} />
      <MapMarks map={bare ? { ...map, labels: [], r: map.r * 1.5 } : map} statusOf={statusOf} lang={lang} />
    </svg>
  )
}

const waveWords = {
  en: {
    burst: (m: string) => `Most of it came in ${m}`, steady: 'How it built up', in: (n: string, m: string) => `+${n} in ${m}`,
    note: 'Places limiting access at the end of each month.', undated: (n: string, y: string) => `${n} more are reported only as “${y}”, so they are left out.`,
  },
  bn: {
    burst: (m: string) => `বেশিরভাগই ${m} মাসে`, steady: 'যেভাবে বাড়ল', in: (n: string, m: string) => `${m} মাসে +${n}`,
    note: 'প্রতি মাসের শেষে যতগুলো জায়গা বন্ধ বা সীমিত ছিল।', undated: (n: string, y: string) => `আরও ${n}টির রিপোর্টে শুধু “${y}” লেখা, তাই এখানে নেই।`,
  },
}

export function waveTitle({ series, peak }: { series: WaveMonth[]; peak: WaveMonth }, lang: Lang) {
  const last = series.at(-1), total = last ? last.shut + last.restricted : 0
  return peak.added >= 5 && peak.added >= total * 0.4 ? waveWords[lang].burst(fmtDate(peak.month, lang)) : waveWords[lang].steady
}

/** Places limiting access, month by month: shut at the base, restricted on top. */
export function Wave({ series, peak, undated, lang }: { series: WaveMonth[]; peak?: WaveMonth; undated: number; lang: Lang }) {
  const w = waveWords[lang]
  const max = Math.max(1, ...series.map((m) => m.shut + m.restricted))
  const label = series.map((m) => `${fmtDate(m.month, lang)}: ${num(m.shut + m.restricted, lang)}`).join(', ')
  return (
    <figure className="wave">
      <div className="wave-cols" role="img" aria-label={label}>
        {series.map((m, k) => {
          const total = m.shut + m.restricted, top = m === peak && m.added >= 5
          return (
            <div key={m.month} className={top ? 'top' : undefined} title={`${fmtDate(m.month, lang)} · ${num(m.shut, lang)} ${statusLabel[lang].shut}, ${num(m.restricted, lang)} ${statusLabel[lang].restricted}`}>
              {top && k > 5 && <em>{w.in(num(m.added, lang), monthName(Number(m.month.slice(5)), lang))}</em>}
              <b>{total ? num(total, lang) : ''}</b>
              <i className="restricted" style={{ height: `${(m.restricted / max) * 76}%` }} />
              <i className="shut" style={{ height: `${(m.shut / max) * 76}%` }} />
            </div>
          )
        })}
      </div>
      <div className="wave-axis" aria-hidden="true">
        {series.map((m, k) => <span key={m.month}>{monthName(Number(m.month.slice(5)), lang)}{(k === 0 || m.month.endsWith('-01')) && <b>{num(Number(m.month.slice(0, 4)), lang)}</b>}</span>)}
      </div>
      <figcaption>{w.note} {undated > 0 && w.undated(num(undated, lang), num(Number(TODAY.slice(0, 4)), lang))}</figcaption>
    </figure>
  )
}

/** The category's wave for one area or all of them. */
export function CategoryWave({ tracks, field, lang }: { tracks: Track[]; field?: Row; lang: Lang }) {
  const data = wave(tracks, TODAY, field)
  return (
    <section className="sect">
      <h2 className="an">{waveTitle(data, lang)}</h2>
      <Wave {...data} lang={lang} />
    </section>
  )
}

const doing: Record<Lang, Partial<Record<Row, string>>> = {
  en: { signup: 'open an account', pay: 'pay', getpaid: 'get paid', jobs: 'get hired', publish: 'publish', attend: 'attend', fund: 'get funding' },
  bn: {},
}
const either = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} or ${list.at(-1)}` : list[0])

/** What a group of services has in common, in words: "Can't open an account or pay". */
function blocked(rows: readonly Row[], access: Listed['access'], lang: Lang) {
  const by = (s: Status) => rows.filter((r) => access[r] === s)
  const names = (list: Row[]) => list.map((r) => rowLabel[lang][r].toLowerCase()).join(', ')
  const shut = by('shut'), restricted = by('restricted'), reopened = by('reopened')
  const parts = lang === 'en'
    ? [shut.length && `Can’t ${either(shut.map((r) => doing.en[r] ?? rowLabel.en[r].toLowerCase()))}`, restricted.length && `Limits on: ${names(restricted)}`, reopened.length && `Reopened: ${names(reopened)}`]
    : [shut.length && `বন্ধ: ${names(shut)}`, restricted.length && `সীমিত: ${names(restricted)}`, reopened.length && `আবার খোলা: ${names(reopened)}`]
  return parts.filter(Boolean).join('. ') || statusLabel[lang].none
}

/** Services grouped by exactly what is blocked, biggest group first, those with no reports last. */
export function PatternWall({ category, list, lang }: { category: Category; list: Listed[]; lang: Lang }) {
  const rows = rowsByCategory[category]
  const groups = new Map<string, Listed[]>()
  for (const i of list) {
    const key = rows.map((r) => i.access[r] ?? 'none').join()
    groups.set(key, [...(groups.get(key) ?? []), i])
  }
  const quiet = (g: Listed[]) => g.every((i) => i.status === 'none')
  const sorted = [...groups.values()].sort((a, b) => Number(quiet(a)) - Number(quiet(b)) || b.length - a.length)
  return (
    <div className="wall">
      {sorted.map((group) => {
        const access = group[0]?.access ?? {}
        return (
          <section key={rows.map((r) => access[r]).join()} className={quiet(group) ? 'quiet' : undefined}>
            <header>
              <b className="an">{num(group.length, lang)}</b>
              <div>
                <h3>{blocked(rows, access, lang)}</h3>
                <ul>{rows.map((r) => <li key={r}><Glyph status={access[r] ?? 'none'} size={13} />{rowLabel[lang][r]}</li>)}</ul>
              </div>
            </header>
            <div className="tiles">
              {group.map((i) => (
                <Link key={i.href} to="/{-$lang}/$category/$id" params={entryParams(i.href, lang)}>
                  <Mark domain={i.domain} country={i.country} size={44} title={nameIn(i, lang)} />
                  <span>{nameIn(i, lang)}</span>
                </Link>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/** One bar per area, with how many places limit it. Areas nobody reported on say so instead of showing a zero. */
export function AreaBars({ category, list, title, lang }: { category: Category; list: Listed[]; title: Partial<Record<Row, string>>; lang: Lang }) {
  return (
    <div className="areas">
      {rowsByCategory[category].map((r) => {
        const all = list.map((i) => i.access[r] ?? 'none'), counts = distribution(all.map((status) => ({ status }))), limited = all.filter(isLimited).length
        return (
          <div key={r}>
            <p><span>{title[r] ?? rowLabel[lang][r]}</span><b className="an">{counts.none === all.length ? statusLabel[lang].none : num(limited, lang)}</b></p>
            <span className="abar" aria-hidden="true">{statuses.filter((s) => counts[s]).map((s) => <i key={s} className={s} style={{ flexGrow: counts[s] }} />)}</span>
          </div>
        )
      })}
    </div>
  )
}
