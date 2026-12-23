import type { Category, Entity, VisaFree } from './types.ts'
import { confidence, entityState, monthStrip, months, severity, type Confidence, type EntityState, type Status } from './derive.ts'

import { TODAY } from './today.ts'
export { TODAY }
import { shortName, type Lang } from '../lib/i18n.ts'

import { slugOf } from './rows-slug.ts'
export { slugOf }
export const categoryOf = Object.fromEntries(Object.entries(slugOf).map(([c, s]) => [s, c])) as Record<string, Category>

export type Item = Entity & { state: EntityState; strip: Status[]; conf: Confidence; href: string }

// Explicit imports, not import.meta.glob, so plain Node (scripts/seo.ts) loads the same data. New file? Add it here.
// Schema validation runs in tests (data.test.ts) and at build time (vite.config.ts), keeping ArkType out of runtime bundles.
import universities from '../../data/universities.json' with { type: 'json' }
import universitiesWorld from '../../data/universities-world.json' with { type: 'json' }
import companies from '../../data/companies.json' with { type: 'json' }
import cities from '../../data/cities.json' with { type: 'json' }
import publications from '../../data/publications.json' with { type: 'json' }
import tourism from '../../data/tourism.json' with { type: 'json' }
import countries from '../../data/countries.json' with { type: 'json' }
import visaFreeJson from '../../data/visa-free.json' with { type: 'json' }

const rawLists = [
  universities,
  universitiesWorld,
  companies,
  cities,
  publications,
  tourism,
  countries,
] as unknown as Entity[][]

const seen = new Set<string>()
const all: Item[] = []

for (const json of rawLists) {
  for (const e of json) {
    const key = `${e.category}/${e.id}`
    if (seen.has(key)) continue
    seen.add(key)
    all.push({ ...e, state: entityState(e, TODAY), strip: monthStrip(e, TODAY), conf: confidence(e), href: `/${slugOf[e.category]}/${e.id}` })
  }
}

const bySeverity = (a: Item, b: Item) => severity[b.state.status] - severity[a.state.status] || a.name.localeCompare(b.name)

export const items = all.sort(bySeverity)
export const visaFreeList = visaFreeJson as unknown as VisaFree
export const reported = (i: Item) => i.state.status !== 'none'

const byKey = new Map<string, Item>()
const byCategory = new Map<Category, Item[]>()
for (const i of items) {
  byKey.set(`${i.category}/${i.id}`, i)
  let list = byCategory.get(i.category)
  if (!list) byCategory.set(i.category, (list = []))
  list.push(i)
}

export function inCategory(c: Category) {
  return byCategory.get(c) ?? []
}

export function get(c: Category, id: string) {
  return byKey.get(`${c}/${id}`)
}

export type CategoryCounts = { total: number; reported: number; shut: number; restricted: number; unclear: number; disputed: number; reopened: number }
const countsCache = new Map<Category, CategoryCounts>()
export function counts(c: Category): CategoryCounts {
  let cached = countsCache.get(c)
  if (cached) return cached
  const list = inCategory(c)
  let rep = 0, shut = 0, restricted = 0, unclear = 0, disputed = 0, reopened = 0
  for (const i of list) {
    const s = i.state.status
    if (s !== 'none') rep++
    if (s === 'shut') shut++
    else if (s === 'restricted') restricted++
    else if (s === 'unclear') unclear++
    else if (s === 'disputed') disputed++
    else if (s === 'reopened') reopened++
  }
  cached = { total: list.length, reported: rep, shut, restricted, unclear, disputed, reopened }
  countsCache.set(c, cached)
  return cached
}

export const totals = {
  places: items.filter((i) => i.state.status !== 'none' && i.state.status !== 'reopened').length,
  reopened: items.filter((i) => i.state.status === 'reopened').length,
  sources: new Set(items.flatMap((i) => i.events.flatMap((e) => e.sources.map((s) => s.url)))).size,
}

// Country names from the data ("Hong Kong", where Intl says "Hong Kong SAR China" or Safari "China mainland"),
// resolved here on the server and sent as strings, so the server and every browser render the same name.
const regions = { en: new Intl.DisplayNames(['en'], { type: 'region' }), bn: new Intl.DisplayNames(['bn'], { type: 'region' }) }
const countryEntity = new Map(items.filter((i) => (i.category === 'tourism' || i.category === 'country') && i.country).map((i) => [i.country!, i]))
export function countryName(code: string, lang: Lang = 'en') {
  const e = countryEntity.get(code)
  return lang === 'en' ? (shortName[code] ?? e?.name ?? regions.en.of(code) ?? code) : (e?.nameBn ?? regions.bn.of(code) ?? code)
}
export const countryNames = (code: string) => ({ en: countryName(code), bn: countryName(code, 'bn') })

/** Every country with a place that bans or restricts Bangladeshis now, most places first. Global companies have no country. */
export const countriesNow = (() => {
  const n = new Map<string, number>()
  for (const i of items) if (i.country && ['shut', 'restricted', 'disputed', 'unclear'].includes(i.state.status)) n.set(i.country, (n.get(i.country) ?? 0) + 1)
  return [...n].map(([code, count]) => ({ code, count, name: countryNames(code) })).sort((a, b) => b.count - a.count || a.code.localeCompare(b.code))
})()

export type TrendPoint = { month: string; closed: number; bans: number; reopened: number }

/**
 * Per month: places closed at month end (line), new bans and reopenings reported that month (bars).
 * Standing "unavailable" facts are not news, so they never count as a new ban.
 */
export function trendFor(list: Item[]): TrendPoint[] {
  const ms = months(TODAY)
  const byMonth = new Map<string, { bans: number; reopened: number }>()
  for (const m of ms) byMonth.set(m, { bans: 0, reopened: 0 })
  for (const it of list) {
    for (const e of it.events) {
      const bucket = byMonth.get(e.date.slice(0, 7))
      if (!bucket) continue
      if (e.action === 'paused' || e.action === 'restricted' || e.action === 'extended') bucket.bans++
      else if (e.action === 'reopened') bucket.reopened++
    }
  }
  return ms.map((m, i) => {
    let closed = 0
    for (const it of list) {
      const s = it.strip[i]
      if (s === 'shut' || s === 'restricted' || s === 'disputed') closed++
    }
    const bucket = byMonth.get(m)!
    return { month: m, closed, bans: bucket.bans, reopened: bucket.reopened }
  })
}

export type FeedEntry = { item: Item; event: Item['events'][number] }
// News only: 'unavailable' entries are standing facts, not events that happened.
export const feed: FeedEntry[] = items
  .flatMap((item) => item.events.filter((e) => e.action !== 'unavailable').map((event) => ({ item, event })))
  .sort((a, b) => b.event.date.localeCompare(a.event.date))

/** Legal alternatives: curated first, then neighbours in the same category and country with no reports. */
export function stillOpen(item: Item): { name: string; note?: string; href?: string }[] {
  if (item.stillOpen?.length) return item.stillOpen
  if (item.category === 'tourism' && visaFreeList)
    return visaFreeList.destinations.slice(0, 5).map((d) => ({ name: d.name, note: d.access === 'visa-free' ? 'Visa-free' : d.access === 'voa' ? 'Visa on arrival' : 'eVisa' }))
  return inCategory(item.category)
    .filter((o) => o.id !== item.id && o.country === item.country && o.state.status === 'none')
    .slice(0, 3)
    .map((o) => ({ name: o.name, note: 'No reports', href: o.href }))
}
