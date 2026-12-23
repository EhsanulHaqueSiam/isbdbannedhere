import { distribution, pageSize } from './explorer.ts'
import { categories, rowsByCategory, type Category, type Row } from './rows.ts'
import { categoryOf, counts, countriesNow, countryNames, feed, get, inCategory, items, slugOf, stillOpen, totals, visaFreeList, type Item } from './index.ts'
import { hubBySlug, hubs, type Hub } from './hubs.ts'
import { purposes, stories as toolStories, verdict, week, type Purpose, type Story as ToolStory, type Verdict } from './tools.ts'
import { monthStrip, severity, type Status } from './derive.ts'
import { leadRow } from '../lib/i18n.ts'
import { TODAY } from './today.ts'
import { cityMap, countryMap, type PlaceMap } from './atlas.ts'
import { dating, encode, trackOf, wave, type Track } from './track.ts'
import { months } from './derive.ts'
import press from './press.json' with { type: 'json' }

// Server- and build-only payload builders for all static routes.
// Emitted as immutable JSON under /d/<hash>/ at build time so client navigations hit Cloudflare Static Assets (0 Worker invocations).

const pressMap = press as Record<string, string>
export const pressFor = (i: Item) =>
  Object.fromEntries(i.events.flatMap((e) => e.sources).map((s) => [s.url, pressMap[s.url] || '']).filter(([, v]) => v))

// Compact item representation for lists (no unused 13-month `strip` array, saving ~50 KB on the home page alone).
const lite = (i: Item) => ({
  id: i.id,
  category: i.category,
  name: i.name,
  nameBn: i.nameBn,
  country: i.country,
  city: i.city,
  domain: i.domain,
  href: i.href,
  status: i.state.status,
  sources: i.conf.sources,
  since: leadRow(i)?.since,
})
export type Lite = ReturnType<typeof lite>

// Minimal item shape for story clusters (max 8 logo marks rendered per story).
const storyItem = (i: Item) => ({
  id: i.id,
  category: i.category,
  name: i.name,
  nameBn: i.nameBn,
  country: i.country,
  domain: i.domain,
  href: i.href,
  status: i.state.status,
})

function buildStories() {
  const groups = new Map<string, { items: Item[]; event: Item['events'][number] }>()
  for (const { item, event } of feed) {
    if (!event.sources.some((s) => s.tier === 'press')) continue
    const key = `${item.category}|${event.date}|${event.sources[0]?.url}`
    const g = groups.get(key)
    if (g) g.items.push(item)
    else groups.set(key, { items: [item], event })
  }
  return [...groups.values()].slice(0, 6).map(({ items: its, event }) => ({
    date: event.date,
    summary: event.summary,
    summaryBn: event.summaryBn,
    publisher: event.sources[0]?.publisher,
    url: event.sources[0]?.url,
    sources: new Set(its.flatMap((i) => i.events.filter((e) => e.date === event.date).flatMap((e) => e.sources.map((s) => s.url)))).size,
    count: its.length,
    items: its.slice(0, 8).map(storyItem),
    mixed: new Set(its.map((i) => i.state.status)).size > 1,
    country: its[0]?.country && its.every((i) => i.country === its[0]?.country) ? countryNames(its[0].country) : undefined,
  }))
}

export type RegionKey = 'gulf' | 'europe' | 'asia' | 'americas_africa'
const regionOf = (code: string): RegionKey => {
  if (['AE', 'SA', 'OM', 'BH', 'KW', 'QA', 'IQ', 'JO', 'LB', 'EG', 'LY', 'MA'].includes(code)) return 'gulf'
  if (['GB', 'IE', 'DE', 'FR', 'IT', 'ES', 'PT', 'NL', 'BE', 'CH', 'AT', 'SE', 'FI', 'NO', 'DK', 'PL', 'CZ', 'HU', 'RO', 'BG', 'GR', 'CY', 'MT', 'HR', 'LT', 'RS', 'BA', 'GE', 'TR', 'RU'].includes(code)) return 'europe'
  if (['AU', 'NZ', 'IN', 'PK', 'LK', 'NP', 'BT', 'MV', 'VN', 'TH', 'MY', 'SG', 'ID', 'PH', 'KH', 'LA', 'MM', 'BN', 'CN', 'HK', 'TW', 'JP', 'KR', 'UZ', 'KZ', 'KG', 'AZ'].includes(code)) return 'asia'
  return 'americas_africa'
}

function categoryItem(i: Item) {
  const access: Partial<Record<Row, Status>> = {}
  for (const row of rowsByCategory[i.category]) access[row] = i.state.rows[row]?.status ?? 'none'
  return { ...lite(i), access, track: trackOf(i, TODAY), countryName: i.country ? countryNames(i.country) : undefined }
}

// Per-field history is requested only when a reader starts exploring. Empty fields never had a report.
export function exploreItem(i: Item) {
  const history: Partial<Record<Row, Status[]>> = {}
  for (const row of rowsByCategory[i.category]) {
    if (i.events.some(e => !e.rows.length || e.rows.includes(row))) history[row] = monthStrip(i, TODAY, i.strip.length, row)
  }
  const changes = i.events.filter(e => e.action !== 'unavailable').map(({ date, action, rows }) => ({ date, action, rows }))
  return { ...lite(i), aliases: i.aliases, strip: i.strip, dating: dating(i.events, months(TODAY)[0] ?? TODAY), history, changes }
}
export type ExploreItem = ReturnType<typeof exploreItem>
let exploreCache: ExploreItem[] | undefined
export const explorePayload = () => (exploreCache ??= items.map(exploreItem))

let homeCache: HomePayload | undefined
function computeHome() {
  const codes = new Set(items.flatMap(i => i.country ? [i.country] : []))
  return {
    totals,
    passport: visaFreeList,
    tracked: items.length,
    hubs: hubs.map(({ code, slug, places }) => ({ code, slug, places })),
    names: Object.fromEntries([...codes].map(code => [code, countryNames(code)])),
    tiles: categories.map(category => ({ category, ...counts(category) })),
    stories: buildStories(),
    first: items.slice(0, pageSize).map(lite),
  }
}
export type HomePayload = ReturnType<typeof computeHome>
export const homePayload = () => (homeCache ??= computeHome())

function byCountry(category: Category) {
  const codes = new Set(inCategory(category).flatMap(i => i.country ? [i.country] : []))
  return [...codes].map(code => ({ code, name: countryNames(code) }))
}

export type StudyBreakdownData = {
  byCountry: ReturnType<typeof byCountry>
  studentVisas: { id: string; code: string; name: { en: string; bn: string }; status: Status; since?: string; href: string }[]
}

export type TravelBreakdownData = {
  passport: {
    retrieved: string
    url: string
    groups: {
      access: 'visa-free' | 'voa' | 'evisa'
      items: { country: string; name: string; nameBn: string; days: number | null }[]
    }[]
  } | null
}

function buildStudyBreakdown(): StudyBreakdownData {
  const studentVisas = inCategory('country')
    .flatMap((c) => {
      const r = c.state.rows.student
      if (!r || r.status === 'none' || !c.country) return []
      return [{ id: c.id, code: c.country, name: countryNames(c.country), status: r.status, since: r.since, href: c.href }]
    })
    .sort((a, b) => severity[b.status] - severity[a.status] || a.name.en.localeCompare(b.name.en))
  return { byCountry: byCountry('university'), studentVisas }
}

function buildTravelBreakdown(): TravelBreakdownData {
  const passport = visaFreeList
    ? {
        retrieved: visaFreeList.source.retrieved,
        url: visaFreeList.source.url,
        groups: (['visa-free', 'voa', 'evisa'] as const).map((access) => ({
          access,
          items: visaFreeList.destinations
            .filter((d) => d.access === access)
            .map((d) => ({
              country: d.country,
              name: d.name,
              nameBn: d.nameBn ?? d.name,
              days: d.days ?? null,
            })),
        })),
      }
    : null
  return { passport }
}

export type RowBreakdownData = {
  byRegion?: { region: RegionKey; codes: string[] }[]
}

function buildRowBreakdown(cat: Category): RowBreakdownData {
  // One city or visa entry per country, so countries would be a list of full bars. Regions say more.
  if (cat !== 'country' && cat !== 'city' && cat !== 'tourism') return {}
  const regions = new Map<RegionKey, string[]>()
  for (const { code } of byCountry(cat)) {
    const region = regionOf(code)
    const codes = regions.get(region) ?? []
    codes.push(code)
    regions.set(region, codes)
  }
  return { byRegion: [...regions].map(([region, codes]) => ({ region, codes })) }
}

const catCache = new Map<string, CategoryPayload | null>()
export type CategoryPayload = {
  category: Category
  counts: ReturnType<typeof counts>
  list: ReturnType<typeof categoryItem>[]
  study?: StudyBreakdownData
  travel?: TravelBreakdownData
  rows?: RowBreakdownData
  map?: { code?: string; name?: { en: string; bn: string }; place: PlaceMap }
}

/** Universities crowd into one country, so that country is the map. Cities sit on the world. */
function categoryMap(c: Category): CategoryPayload['map'] {
  const list = inCategory(c)
  if (c === 'city') return { place: cityMap(list) }
  if (c !== 'university') return undefined
  const code = countriesNow.find(({ code }) => list.some((i) => i.country === code))?.code
  const place = code && countryMap(code, list)
  return place ? { code, name: countryNames(code), place } : undefined
}

export function categoryPayload(slug: string): CategoryPayload | null {
  if (catCache.has(slug)) return catCache.get(slug)!
  const c = categoryOf[slug] as Category | undefined
  const out = c
    ? {
        category: c,
        counts: counts(c),
        list: inCategory(c).map(categoryItem),
        map: categoryMap(c),
        ...(c === 'university' ? { study: buildStudyBreakdown() } : {}),
        ...(c === 'tourism' ? { travel: buildTravelBreakdown() } : {}),
        rows: buildRowBreakdown(c),
      }
    : null
  catCache.set(slug, out)
  return out
}

/** The entry among the places it is fairly compared with: its category in its country, or the whole category when that is too few. */
function peersOf(item: Item) {
  const all = inCategory(item.category), local = all.filter((i) => i.country === item.country)
  const here = Boolean(item.country) && local.length >= 5
  const list = here ? local : all
  return { country: here && item.country ? countryNames(item.country) : undefined, all: encode(list.map((i) => i.state.status)), index: list.indexOf(item) }
}

export type ItemPayload = { item: Item; stillOpen: ReturnType<typeof stillOpen>; press: Record<string, string>; peers: ReturnType<typeof peersOf>; countryName?: { en: string; bn: string }; hub?: string }
export function itemPayload(slug: string, id: string): ItemPayload | null {
  const c = categoryOf[slug] as Category | undefined
  const item = c && get(c, id)
  if (!item) return null
  const hub = hubs.find((h) => h.code === item.country)
  return { item, stillOpen: stillOpen(item), press: pressFor(item), peers: peersOf(item), countryName: item.country ? countryNames(item.country) : undefined, hub: hub?.slug }
}

export type HubPayload = { hub: Hub; map: PlaceMap | null; tracks: Record<string, Track>; verdicts?: CountryVerdicts['verdicts']; others: { code: string; slug: string; name: { en: string; bn: string }; places: number }[] }
const hubOthers = hubs.map((h) => ({ code: h.code, slug: h.slug, name: h.name, places: h.places }))
export function hubPayload(slug: string): HubPayload | null {
  const hub = hubBySlug.get(slug)
  if (!hub) return null
  const entries = items.filter((i) => i.country === hub.code)
  return { hub, map: countryMap(hub.code, entries.filter((i) => i.events.length)), tracks: Object.fromEntries(entries.map((i) => [i.href, trackOf(i, TODAY)])), verdicts: verdictsPayload().find(c => c.code === hub.code)?.verdicts, others: hubOthers.filter((h) => h.slug !== hub.slug) }
}

export type SearchEntry = Lite & { aliases: string[] }
let searchCache: SearchEntry[] | null = null
export const searchIndexPayload = (): SearchEntry[] => (searchCache ??= items.map((i) => ({ ...lite(i), aliases: i.aliases })))

const statusTotals = () => distribution(items.map((i) => ({ status: i.state.status })))

/** Every distinct link behind the data, by how official it is and by who published it. */
function sourceTotals() {
  const sources = [...new Map(items.flatMap((i) => i.events.flatMap((e) => e.sources)).map((s) => [s.url, s])).values()]
  const by = new Map<string, { name: string; url: string; count: number }>()
  for (const s of sources) {
    const p = by.get(s.publisher) ?? { name: s.publisher, url: s.url, count: 0 }
    by.set(s.publisher, { ...p, count: p.count + 1 })
  }
  return {
    tiers: (['official', 'press', 'community'] as const).map((tier) => ({ tier, count: sources.filter((s) => s.tier === tier).length })),
    publishers: [...by.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 12),
  }
}

/** Reopenings and denials, newest first. One report about a country and its cities is one correction. */
function corrections() {
  const by = new Map<string, AboutPayload['corrections'][number]>()
  for (const { item, event } of feed) {
    if (event.action !== 'denied' && event.action !== 'reopened') continue
    const seen = by.get(event.date + event.summary)
    if (seen) seen.items.push(lite(item))
    else by.set(event.date + event.summary, { items: [lite(item)], date: event.date, summary: event.summary, summaryBn: event.summaryBn })
  }
  return [...by.values()].slice(0, 20)
}

let aboutCache: AboutPayload | null = null
export type AboutPayload = {
  totals: typeof totals
  visaFree: NonNullable<typeof visaFreeList>['source'] | null
  tiers: { tier: 'official' | 'press' | 'community'; count: number }[]
  publishers: { name: string; url: string; count: number }[]
  statuses: ReturnType<typeof statusTotals>
  corrections: { items: Lite[]; date: string; summary: string; summaryBn?: string }[]
}
export const aboutPayload = (): AboutPayload =>
  (aboutCache ??= {
    totals,
    visaFree: visaFreeList?.source ?? null,
    ...sourceTotals(),
    statuses: statusTotals(),
    corrections: corrections(),
  })

export type CountryVerdicts = { code: string; name: { en: string; bn: string }; verdicts: Record<Purpose, Verdict> }
let verdictsCache: CountryVerdicts[] | null = null
export function verdictsPayload(): CountryVerdicts[] {
  if (verdictsCache) return verdictsCache
  const rank = new Map(countriesNow.map((c, k) => [c.code, k]))
  const codes = [...new Set(items.flatMap((i) => (i.country ? [i.country] : [])))]
  verdictsCache = codes
    .map((code) => ({ code, name: countryNames(code), verdicts: Object.fromEntries(purposes.map((p) => [p, verdict(items, code, p)])) as Record<Purpose, Verdict> }))
    .filter((c) => purposes.some((p) => c.verdicts[p].total))
    .sort((a, b) => (rank.get(a.code) ?? 999) - (rank.get(b.code) ?? 999) || a.name.en.localeCompare(b.name.en))
  return verdictsCache
}

export type PlacedStory = ToolStory & { place?: { en: string; bn: string } }
const placed = (s: ToolStory): PlacedStory => {
  const c = s.items[0]?.country
  return { ...s, place: c && s.items.every((i) => i.country === c) ? countryNames(c) : undefined }
}

/** What a country page, /check and /compare draw: the outline and every place there we track. */
export type ShapePayload = { code: string; map: PlaceMap | null }
export const shapePayload = (code: string): ShapePayload | null =>
  verdictsPayload().some((c) => c.code === code) ? { code, map: countryMap(code, items.filter((i) => i.country === code)) } : null

export type WeekPayload = { year: ReturnType<typeof wave>['series']; undated: number; from: string; to: string; counts: ReturnType<typeof week>['counts']; stories: PlacedStory[]; latest: PlacedStory[] }
let weekCache: WeekPayload | null = null
export function weekPayload(): WeekPayload {
  if (weekCache) return weekCache
  const w = week(feed, TODAY)
  const { series, undated } = wave(items.map((i) => trackOf(i, TODAY)).filter((t) => t.dating !== 'standing'), TODAY)
  weekCache = { year: series, undated, from: w.from, to: w.to, counts: w.counts, stories: w.stories.map(placed), latest: toolStories(feed).slice(0, 6).map(placed) }
  return weekCache
}

/** Resolves any relative static data path (e.g. "home.json", "cat/universities.json", "item/universities/london-met.json"). */
export function resolveStaticPayload(relPath: string): unknown | null {
  if (relPath === 'explore.json') return explorePayload()
  if (relPath === 'home.json') return homePayload()
  if (relPath === 'about.json') return aboutPayload()
  if (relPath === 'search.json') return searchIndexPayload()
  if (relPath === 'verdicts.json') return verdictsPayload()
  if (relPath === 'week.json') return weekPayload()
  if (relPath.startsWith('shape/') && relPath.endsWith('.json')) return shapePayload(relPath.slice(6, -5))
  if (relPath.startsWith('cat/') && relPath.endsWith('.json')) return categoryPayload(relPath.slice(4, -5))
  if (relPath.startsWith('hub/') && relPath.endsWith('.json')) return hubPayload(relPath.slice(4, -5))
  if (relPath.startsWith('item/') && relPath.endsWith('.json')) {
    const rest = relPath.slice(5, -5)
    const slash = rest.indexOf('/')
    if (slash > 0) return itemPayload(rest.slice(0, slash), rest.slice(slash + 1))
  }
  return null
}

/** Every static JSON payload to emit into dist/client/d/<hash>/ at build time. */
export function allStaticPayloads(): Record<string, unknown> {
  const out: Record<string, unknown> = {
    'home.json': homePayload(),
    'explore.json': explorePayload(),
    'about.json': aboutPayload(),
    'search.json': searchIndexPayload(),
    'verdicts.json': verdictsPayload(),
    'week.json': weekPayload(),
  }
  for (const c of categories) {
    const slug = slugOf[c]
    out[`cat/${slug}.json`] = categoryPayload(slug)
  }
  for (const { code } of verdictsPayload()) out[`shape/${code}.json`] = shapePayload(code)
  for (const h of hubs) out[`hub/${h.slug}.json`] = hubPayload(h.slug)
  for (const i of items) {
    const slug = slugOf[i.category]
    out[`item/${slug}/${i.id}.json`] = itemPayload(slug, i.id)
  }
  return out
}
