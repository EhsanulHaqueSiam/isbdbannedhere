import { after, isLimited, months, monthStrip, type Status } from './derive.ts'
import { rowsByCategory, type Row } from './rows.ts'
import type { Entity, Event } from './types.ts'

// Month-by-month history for lists and charts, one letter per month, so 340 places cost a few KB.

/** Months shown in lists and on category charts. */
export const SPAN = 18

const letters = { n: 'none', s: 'shut', r: 'restricted', u: 'unclear', d: 'disputed', o: 'reopened' } as const satisfies Record<string, Status>
type Letter = keyof typeof letters
const isLetter = (c: string): c is Letter => c in letters
const letterOf: Record<Status, Letter> = { none: 'n', shut: 's', restricted: 'r', unclear: 'u', disputed: 'd', reopened: 'o' }

export const encode = (strip: Status[]) => strip.map((s) => letterOf[s]).join('')
export const decode = (track: string): Status[] => [...track].map((c) => (isLetter(c) ? letters[c] : 'none'))

/**
 * How well the reports say when something happened.
 * months: at least one report names a month. year: reports only name a recent year, so the month a strip would show is
 * made up. standing: the place never offered this to Bangladesh, so there is no start. none: no reports.
 */
export type Dating = 'months' | 'year' | 'standing' | 'none'

export function dating(events: Pick<Event, 'date' | 'action'>[], windowStart: string): Dating {
  if (!events.length) return 'none'
  const news = events.filter((e) => e.action !== 'unavailable')
  if (!news.length) return 'standing'
  return news.every((e) => e.date.length === 4 && `${e.date}-12` >= windowStart) ? 'year' : 'months'
}

export type Track = { dating: Dating; all: string } & { rows: Partial<Record<Row, string>> }

/** The place's history overall and per area. An area with no reports is left out. */
export function trackOf(entity: Entity, today: string, span = SPAN): Track {
  const rows: Partial<Record<Row, string>> = {}
  for (const row of rowsByCategory[entity.category]) {
    if (entity.events.some((e) => !e.rows.length || e.rows.includes(row))) rows[row] = encode(monthStrip(entity, today, span, row))
  }
  return { dating: dating(entity.events, months(today, span)[0] ?? today), all: encode(monthStrip(entity, today, span)), rows }
}

export const trackFor = (track: Track, row?: Row) => (row ? track.rows[row] : track.all) ?? 'n'.repeat(track.all.length)

export type Run = { status: Status; from: number; length: number }
/** Consecutive months with one status, as a single run. */
export function runs(strip: Status[]): Run[] {
  const out: Run[] = []
  strip.forEach((status, from) => {
    const last = out.at(-1)
    if (last?.status === status) last.length++
    else out.push({ status, from, length: 1 })
  })
  return out
}

export type WaveMonth = { month: string; shut: number; restricted: number; added: number }
/**
 * Places limiting access at the end of each month. Places dated only by year are counted in `undated`, never drawn:
 * they would all land in January and read as a wave that nobody reported.
 */
export function wave(tracks: Track[], today: string, row?: Row) {
  const drawn = tracks.filter((t) => t.dating !== 'year').map((t) => decode(trackFor(t, row)))
  const dates = months(today, SPAN)
  let before = 0
  const series = dates.map((month, k): WaveMonth => {
    const shut = drawn.filter((s) => s[k] === 'shut').length, restricted = drawn.filter((s) => s[k] === 'restricted').length
    const added = k ? shut + restricted - before : 0
    before = shut + restricted
    return { month, shut, restricted, added }
  })
  const peak = series.reduce((a, b) => (b.added > a.added ? b : a))
  return { series, peak, undated: tracks.filter((t) => t.dating === 'year' && isLimited(decode(trackFor(t, row)).at(-1) ?? 'none')).length }
}

/** Where a date falls on an axis of whole months, in percent. A month without a day sits in the middle of the month. */
export function position(date: string, dates: string[]) {
  const first = dates[0] ?? date
  const index = (d: string) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7) || 1) - 1
  const day = date.length === 10 ? (Number(date.slice(8)) - 1) / 31 : 0.5
  return Math.min(100, Math.max(0, ((index(date) - index(first) + day) / dates.length) * 100))
}

/** Pushes marks apart so neighbours sit at least `gap` percent from each other and stay on the axis. */
export function spread(at: number[], gap: number) {
  const out = [...at]
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i]!, out[i - 1]! + gap)
  if (out.length) out[out.length - 1] = Math.min(out.at(-1)!, 100 - gap / 2)
  for (let i = out.length - 2; i >= 0; i--) out[i] = Math.min(out[i]!, out[i + 1]! - gap)
  return out.map((x) => Math.max(x, 0))
}

/** Months for one place's timeline: from just before its first dated report, 13 to 36 of them. */
export function timelineMonths(events: Pick<Event, 'date' | 'action'>[], today: string) {
  const first = events.filter((e) => e.action !== 'unavailable').map((e) => after(e.date.length === 4 ? `${e.date}-01` : e.date.slice(0, 7))).sort()[0] ?? today
  const back = (Number(today.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(first.slice(5, 7)) + 3
  return months(today, Math.min(36, Math.max(13, back)))
}
