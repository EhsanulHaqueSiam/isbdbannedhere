import { categories, rowsByCategory, type Category, type Row } from './rows.ts'
import { categoryOf, counts, countriesNow, countryNames, feed, get, inCategory, items, slugOf, stillOpen, totals, trendFor, visaFreeList, type Item } from './index.ts'
import { hubBySlug, hubs, type Hub } from './hubs.ts'
import { purposes, stories as toolStories, verdict, week, type Purpose, type Story as ToolStory, type Verdict } from './tools.ts'
import { after, severity, type Status } from './derive.ts'
import { leadRow } from '../lib/i18n.ts'
import { TODAY } from './today.ts'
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

const isActive = (s: Status) => s === 'shut' || s === 'restricted' || s === 'unclear' || s === 'disputed'
const studyLevels = ['bachelors', 'masters', 'phd', 'research'] as const
const travelRows = ['entry', 'transit'] as const
const companyRows = ['signup', 'pay', 'getpaid', 'jobs'] as const

export type RegionKey = 'gulf' | 'europe' | 'asia' | 'americas_africa'
const regionOf = (code: string): RegionKey => {
  if (['AE', 'SA', 'OM', 'BH', 'KW', 'QA', 'IQ', 'JO', 'LB', 'EG', 'LY', 'MA'].includes(code)) return 'gulf'
  if (['GB', 'IE', 'DE', 'FR', 'IT', 'ES', 'PT', 'NL', 'BE', 'CH', 'AT', 'SE', 'FI', 'NO', 'DK', 'PL', 'CZ', 'HU', 'RO', 'BG', 'GR', 'CY', 'MT', 'HR', 'LT', 'RS', 'BA', 'GE', 'TR', 'RU'].includes(code)) return 'europe'
  if (['AU', 'NZ', 'IN', 'PK', 'LK', 'NP', 'BT', 'MV', 'VN', 'TH', 'MY', 'SG', 'ID', 'PH', 'KH', 'LA', 'MM', 'BN', 'CN', 'HK', 'TW', 'JP', 'KR', 'UZ', 'KZ', 'KG', 'AZ'].includes(code)) return 'asia'
  return 'americas_africa'
}

function countByRow<R extends Row>(list: Item[], rows: readonly R[]) {
  return rows.map((row) => {
    const c: Partial<Record<Status, number>> = {}
    for (const item of list) {
      const st = item.state.rows[row]?.status ?? 'none'
      c[st] = (c[st] ?? 0) + 1
    }
    return { row, counts: c }
  })
}

function buildAbroadSummary(codes: string[]) {
  const unis = inCategory('university')
  const tour = inCategory('tourism')
  const comps = inCategory('company')
  const byPurpose: Record<Purpose, string[]> = { study: [], work: [], visit: [] }
  const matrix: {
    code: string
    region: RegionKey
    name: { en: string; bn: string }
    study: Status
    studyUnis: number
    studyUnisTotal: number
    visit: Status
    work: Status
    affected: boolean
  }[] = []

  for (const code of codes) {
    const s = verdict(items, code, 'study')
    const v = verdict(items, code, 'visit')
    const w = verdict(items, code, 'work')
    if (isActive(s.worst)) byPurpose.study.push(code)
    if (isActive(v.worst)) byPurpose.visit.push(code)
    if (isActive(w.worst)) byPurpose.work.push(code)
    const cUnis = unis.filter((u) => u.country === code)
    const affected = s.worst !== 'none' || v.worst !== 'none' || w.worst !== 'none'
    matrix.push({
      code,
      region: regionOf(code),
      name: countryNames(code),
      study: s.worst,
      studyUnis: cUnis.filter((u) => isActive(u.state.status)).length,
      studyUnisTotal: cUnis.length,
      visit: v.worst,
      work: w.worst,
      affected,
    })
  }
  matrix.sort(
    (a, b) =>
      Math.max(severity[b.study], severity[b.visit], severity[b.work]) - Math.max(severity[a.study], severity[a.visit], severity[a.work]) ||
      severity[b.study] + severity[b.visit] + severity[b.work] - (severity[a.study] + severity[a.visit] + severity[a.work]) ||
      b.studyUnis - a.studyUnis ||
      a.name.en.localeCompare(b.name.en),
  )

  const vf = visaFreeList?.destinations ?? []
  const uniCounts = counts('university')
  const tourCounts = counts('tourism')
  const compCounts = counts('company')

  return {
    byPurpose,
    study: {
      countries: byPurpose.study.length,
      unis: uniCounts,
      levels: countByRow(unis, studyLevels),
    },
    travel: {
      countries: byPurpose.visit.length,
      tourism: tourCounts,
      rows: countByRow(tour, travelRows),
      passport: {
        visaFree: vf.filter((d) => d.access === 'visa-free').length,
        voa: vf.filter((d) => d.access === 'voa').length,
        evisa: vf.filter((d) => d.access === 'evisa').length,
        total: vf.length,
        retrieved: visaFreeList?.source.retrieved ?? TODAY,
      },
    },
    companies: {
      counts: compCounts,
      rows: countByRow(comps, companyRows),
      reopenedNames: comps.filter((c) => c.state.status === 'reopened').map((c) => ({ id: c.id, name: c.name, nameBn: c.nameBn })),
    },
    matrix,
  }
}
export type AbroadSummary = ReturnType<typeof buildAbroadSummary>

let homeCache: ReturnType<typeof computeHome> | null = null
function computeHome() {
  const silent = items
    .filter((i) => i.state.status === 'unclear')
    .map((i) => {
      const until = Object.values(i.state.rows).find((r) => r?.status === 'unclear')?.until
      return { id: i.id, name: i.name, nameBn: i.nameBn, href: i.href, days: until ? Math.round((Date.parse(TODAY) - Date.parse(after(until))) / 86_400_000) : null }
    })
    .filter((i) => i.days !== null && i.days >= 0)
  const tally: Partial<Record<Status, number>> = {}
  const byCat: Partial<Record<Category, number>> = {}
  const codeSet = new Set<string>()
  for (const i of items) {
    tally[i.state.status] = (tally[i.state.status] ?? 0) + 1
    byCat[i.category] = (byCat[i.category] ?? 0) + 1
    if (i.country) codeSet.add(i.country)
  }
  const countryCodes = [...codeSet].sort()
  return {
    totals,
    tracked: items.length,
    tally,
    byCat,
    countryCodes,
    tiles: categories.map((c) => ({ category: c, ...counts(c) })),
    countries: countriesNow,
    trend: trendFor(items),
    stories: buildStories(),
    silent,
    abroad: buildAbroadSummary(countryCodes),
    // Only the first 25 rows are serialized into index.html; filtering or page 2+ loads the cached static search.json.
    top25: items.slice(0, 25).map(lite),
  }
}
export type HomePayload = ReturnType<typeof computeHome>
export const homePayload = () => (homeCache ??= computeHome())

export type StudyBreakdownData = {
  byCountry: { code: string; name: { en: string; bn: string }; total: number; active: number; counts: Partial<Record<Status, number>> }[]
  byLevel: { row: (typeof studyLevels)[number]; counts: Partial<Record<Status, number>> }[]
  studentVisas: { id: string; code: string; name: { en: string; bn: string }; status: Status; since?: string; href: string }[]
}

export type TravelBreakdownData = {
  byRow: { row: (typeof travelRows)[number]; counts: Partial<Record<Status, number>> }[]
  passport: {
    retrieved: string
    url: string
    groups: {
      access: 'visa-free' | 'voa' | 'evisa'
      items: { country: string; name: string; nameBn: string; days: number | null; restricted?: Status }[]
    }[]
  } | null
}

function buildStudyBreakdown(): StudyBreakdownData {
  const unis = inCategory('university')
  const map = new Map<string, { total: number; active: number; counts: Partial<Record<Status, number>> }>()
  for (const u of unis) {
    if (!u.country) continue
    const g = map.get(u.country) ?? { total: 0, active: 0, counts: {} }
    g.total++
    if (isActive(u.state.status)) g.active++
    g.counts[u.state.status] = (g.counts[u.state.status] ?? 0) + 1
    map.set(u.country, g)
  }
  const byCountry = [...map.entries()]
    .map(([code, g]) => ({ code, name: countryNames(code), ...g }))
    .sort((a, b) => b.active - a.active || b.total - a.total || a.name.en.localeCompare(b.name.en))
  const byLevel = studyLevels.map((row) => {
    const c: Partial<Record<Status, number>> = {}
    for (const u of unis) {
      const st = u.state.rows[row]?.status ?? 'none'
      c[st] = (c[st] ?? 0) + 1
    }
    return { row, counts: c }
  })
  const studentVisas = inCategory('country')
    .flatMap((c) => {
      const r = c.state.rows.student
      if (!r || !isActive(r.status) || !c.country) return []
      return [{ id: c.id, code: c.country, name: countryNames(c.country), status: r.status, since: r.since, href: c.href }]
    })
    .sort((a, b) => severity[b.status] - severity[a.status] || a.name.en.localeCompare(b.name.en))
  return { byCountry, byLevel, studentVisas }
}

function buildTravelBreakdown(): TravelBreakdownData {
  const tour = inCategory('tourism')
  const byRow = travelRows.map((row) => {
    const c: Partial<Record<Status, number>> = {}
    for (const t of tour) {
      const st = t.state.rows[row]?.status ?? 'none'
      c[st] = (c[st] ?? 0) + 1
    }
    return { row, counts: c }
  })
  const tourStatus = new Map<string, Status>()
  for (const t of tour) {
    if (t.country && isActive(t.state.status)) tourStatus.set(t.country, t.state.status)
  }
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
              ...(tourStatus.has(d.country) ? { restricted: tourStatus.get(d.country) } : {}),
            })),
        })),
      }
    : null
  return { byRow, passport }
}

export type RowBreakdownData = {
  byRow: { row: Row; counts: Partial<Record<Status, number>>; affectedIds: string[] }[]
  byRegion?: { region: RegionKey; total: number; active: number; counts: Partial<Record<Status, number>>; codes: string[] }[]
  byCountry?: { code: string; name: { en: string; bn: string }; total: number; active: number; counts: Partial<Record<Status, number>> }[]
}

function buildRowBreakdown(cat: Category): RowBreakdownData {
  const list = inCategory(cat)
  const rows = rowsByCategory[cat]
  const byRow = rows.map((row) => {
    const c: Partial<Record<Status, number>> = {}
    const affectedIds: string[] = []
    for (const item of list) {
      const st = item.state.rows[row]?.status ?? 'none'
      c[st] = (c[st] ?? 0) + 1
      if (isActive(st)) affectedIds.push(item.id)
    }
    return { row, counts: c, affectedIds }
  })
  if (cat === 'country') {
    const rMap = new Map<RegionKey, { total: number; active: number; counts: Partial<Record<Status, number>>; codes: string[] }>()
    for (const r of ['gulf', 'europe', 'asia', 'americas_africa'] as const) rMap.set(r, { total: 0, active: 0, counts: {}, codes: [] })
    for (const item of list) {
      if (!item.country) continue
      const g = rMap.get(regionOf(item.country))!
      g.total++
      g.codes.push(item.country)
      if (isActive(item.state.status)) g.active++
      g.counts[item.state.status] = (g.counts[item.state.status] ?? 0) + 1
    }
    return { byRow, byRegion: [...rMap.entries()].map(([region, g]) => ({ region, ...g })) }
  }
  if (cat === 'city') {
    const cMap = new Map<string, { total: number; active: number; counts: Partial<Record<Status, number>> }>()
    for (const item of list) {
      if (!item.country) continue
      const g = cMap.get(item.country) ?? { total: 0, active: 0, counts: {} }
      g.total++
      if (isActive(item.state.status)) g.active++
      g.counts[item.state.status] = (g.counts[item.state.status] ?? 0) + 1
      cMap.set(item.country, g)
    }
    const byCountry = [...cMap.entries()]
      .map(([code, g]) => ({ code, name: countryNames(code), ...g }))
      .sort((a, b) => b.active - a.active || b.total - a.total || a.name.en.localeCompare(b.name.en))
    return { byRow, byCountry }
  }
  return { byRow }
}

const catCache = new Map<string, CategoryPayload | null>()
export type CategoryPayload = {
  category: Category
  counts: ReturnType<typeof counts>
  list: Lite[]
  trend: ReturnType<typeof trendFor>
  study?: StudyBreakdownData
  travel?: TravelBreakdownData
  rows?: RowBreakdownData
}
export function categoryPayload(slug: string): CategoryPayload | null {
  if (catCache.has(slug)) return catCache.get(slug)!
  const c = categoryOf[slug] as Category | undefined
  const out = c
    ? {
        category: c,
        counts: counts(c),
        list: inCategory(c).map(lite),
        trend: trendFor(inCategory(c)),
        ...(c === 'university' ? { study: buildStudyBreakdown() } : {}),
        ...(c === 'tourism' ? { travel: buildTravelBreakdown() } : {}),
        ...(c === 'company' || c === 'country' || c === 'city' || c === 'publication' ? { rows: buildRowBreakdown(c) } : {}),
      }
    : null
  catCache.set(slug, out)
  return out
}

export type ItemPayload = { item: Item; stillOpen: ReturnType<typeof stillOpen>; press: Record<string, string> }
export function itemPayload(slug: string, id: string): ItemPayload | null {
  const c = categoryOf[slug] as Category | undefined
  const item = c && get(c, id)
  if (!item) return null
  return { item, stillOpen: stillOpen(item), press: pressFor(item) }
}

export type HubPayload = { hub: Hub; others: { code: string; slug: string; name: { en: string; bn: string }; places: number }[] }
const hubOthers = hubs.map((h) => ({ code: h.code, slug: h.slug, name: h.name, places: h.places }))
export function hubPayload(slug: string): HubPayload | null {
  const hub = hubBySlug.get(slug)
  if (!hub) return null
  return { hub, others: hubOthers.filter((h) => h.slug !== hub.slug) }
}

export type SearchEntry = Lite & { aliases: string[] }
let searchCache: SearchEntry[] | null = null
export const searchIndexPayload = (): SearchEntry[] => (searchCache ??= items.map((i) => ({ ...lite(i), aliases: i.aliases })))

let aboutCache: AboutPayload | null = null
export type AboutPayload = {
  totals: typeof totals
  visaFree: NonNullable<typeof visaFreeList>['source'] | null
  corrections: { item: Lite; date: string; summary: string }[]
}
export const aboutPayload = (): AboutPayload =>
  (aboutCache ??= {
    totals,
    visaFree: visaFreeList?.source ?? null,
    corrections: feed.filter(({ event }) => event.action === 'denied' || event.action === 'reopened').slice(0, 20).map(({ item, event }) => ({ item: lite(item), date: event.date, summary: event.summary })),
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

export type WeekPayload = { from: string; to: string; counts: ReturnType<typeof week>['counts']; stories: PlacedStory[]; latest: PlacedStory[] }
let weekCache: WeekPayload | null = null
export function weekPayload(): WeekPayload {
  if (weekCache) return weekCache
  const w = week(feed, TODAY)
  weekCache = { from: w.from, to: w.to, counts: w.counts, stories: w.stories.map(placed), latest: toolStories(feed).slice(0, 6).map(placed) }
  return weekCache
}

/** Resolves any relative static data path (e.g. "home.json", "cat/universities.json", "item/universities/london-met.json"). */
export function resolveStaticPayload(relPath: string): unknown | null {
  if (relPath === 'home.json') return homePayload()
  if (relPath === 'about.json') return aboutPayload()
  if (relPath === 'search.json') return searchIndexPayload()
  if (relPath === 'verdicts.json') return verdictsPayload()
  if (relPath === 'week.json') return weekPayload()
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
    'about.json': aboutPayload(),
    'search.json': searchIndexPayload(),
    'verdicts.json': verdictsPayload(),
    'week.json': weekPayload(),
  }
  for (const c of categories) {
    const slug = slugOf[c]
    out[`cat/${slug}.json`] = categoryPayload(slug)
  }
  for (const h of hubs) out[`hub/${h.slug}.json`] = hubPayload(h.slug)
  for (const i of items) {
    const slug = slugOf[i.category]
    out[`item/${slug}/${i.id}.json`] = itemPayload(slug, i.id)
  }
  return out
}
