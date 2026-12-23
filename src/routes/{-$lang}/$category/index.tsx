import { parseCategory, slugOf } from '../../../data/rows-slug.ts'
import { rowsByCategory, type Category, type Row } from '../../../data/rows.ts'
import type { CategoryPayload, RegionKey, TravelBreakdownData } from '../../../data/payloads.ts'
import { TODAY } from '../../../data/today.ts'
import { SITE, breadcrumbs, ogImage, seo } from '../../../lib/site.ts'
import { Link, createFileRoute, notFound, useHydrated } from '@tanstack/react-router'
import { Suspense, lazy, useState } from 'react'
import { getCategory } from '../../../data/api.ts'
import { severity, type Status } from '../../../data/derive.ts'
import { FilterBar, PassportAccess, StudentVisas, regionLabels, resultStatus, statusCounts } from '../../../components/AbroadViz.tsx'
import { AreaBars, CategoryWave, CountryMap, Legend, ListHead, PatternWall, PlaceRow, entryParams, nameIn } from '../../../components/Atlas.tsx'
import type { Fill } from '../../../components/WorldAtlas.tsx'
import { Glyph, Mark } from '../../../components/ui.tsx'
import { categoryLabel, dict, fmtDate, rowLabel, statusLabel, type Lang } from '../../../lib/i18n.ts'
import { num } from '../../../lib/captions.ts'
import { langOf, useLang } from '../../../lib/lang.ts'
import { statuses } from '../../../data/explorer.ts'
import '../../../category.css'

const WorldAtlas = lazy(() => import('../../../components/WorldAtlas.tsx'))

type Filters = { field?: Row; status?: Status; country?: string; region?: RegionKey }
const fields = Object.values(rowsByCategory).flat()
const regions: RegionKey[] = ['gulf', 'europe', 'asia', 'americas_africa']

export const Route = createFileRoute('/{-$lang}/$category/')({
  params: { parse: parseCategory },
  validateSearch: (s: Record<string, unknown>): Filters => ({
    field: fields.find(r => r === s.field),
    status: statuses.find(value => value === s.status),
    country: typeof s.country === 'string' && /^[A-Z]{2}$/.test(s.country) ? s.country : undefined,
    region: regions.find(value => value === s.region),
  }),
  loader: async ({ params }) => {
    const d = await getCategory({ data: params.category })
    if (!d) throw notFound()
    return d
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return {}
    const { category, counts, list } = loaderData
    const path = `/${slugOf[category]}`
    const label = categoryLabel.en[category]
    const active = counts.shut + counts.restricted
    return seo({
      path,
      lang: langOf(params),
      title: `${listTitle[category](active)} | Is BD banned here?`,
      ogTitle: listTitle[category](active),
      description: `${counts.shut} shut out, ${counts.restricted} restricted, ${counts.disputed + counts.unclear} disputed or unclear, ${counts.reopened} reopened. Each with its sources, as of ${fmtDate(TODAY)}.`,
      image: ogImage(slugOf[category]),
      jsonLd: [
        breadcrumbs([[label, path]]),
        { '@context': 'https://schema.org', '@type': 'ItemList', name: label, itemListElement: list.filter((i) => i.status !== 'none').map((i, k) => ({ '@type': 'ListItem', position: k + 1, name: i.name, url: `${SITE}${i.href}` })) },
      ],
    })
  },
  component: Category,
})

// Search-shaped list titles, from what people in Bangladesh type ("uae visa for bangladeshi").
const listTitle: Record<Category, (n: number) => string> = {
  university: (n) => `${n} universities that shut out or restrict Bangladeshi students`,
  company: (n) => `${n} companies and apps that block or limit Bangladesh`,
  tourism: (n) => `${n} countries with tourist entry or transit restrictions on Bangladeshis`,
  country: (n) => `${n} countries with visa restrictions on Bangladeshis`,
  city: (n) => `${n} cities with restrictions on Bangladeshis`,
  publication: (n) => `${n} grants, journals and payouts with limits on Bangladeshis`,
}

const words = {
  en: {
    areas: { university: 'By degree', company: 'By service', country: 'By visa', tourism: 'By trip', publication: 'By activity', city: 'By purpose' },
    all: 'All', reset: 'Reset filters', country: 'All countries', byCountry: 'By country', byRegion: 'By region', search: 'Search this list',
    noMatch: 'Nothing matches these filters.', every: { university: 'Every university', company: 'Every company', country: 'Every country', tourism: 'Every destination', publication: 'Every publication', city: 'Every city' },
    limits: { university: 'universities limit Bangladeshi students', company: 'services block or limit Bangladesh', country: 'countries limit visas for Bangladeshis', publication: 'grants and platforms limit Bangladeshis', city: 'cities limit Bangladeshis' },
    grouped: 'Grouped by what’s blocked', here: (n: string) => `in ${n}`, shut: 'shut out completely', reopened: 'reopened', none: 'no reports',
    passport: 'destinations let this passport skip the embassy visit', access: { 'visa-free': 'visa-free', voa: 'visa on arrival', evisa: 'eVisa' }, reported: 'with reported limits',
    tiny: (n: string) => `${n} destinations are too small to draw. All are listed below.`, reportedAs: 'Reported',
    noReports: 'No reports means we have no record of a restriction. Check before you apply or pay.', world: 'World map', results: 'results', result: 'result',
    ask: { signup: 'Won’t open an account', pay: 'Won’t take payment', getpaid: 'Won’t pay you', jobs: 'Hiring', publish: 'Won’t publish you', attend: 'Limits attending', fund: 'Won’t fund you' },
  },
  bn: {
    areas: { university: 'ডিগ্রি অনুযায়ী', company: 'সেবা অনুযায়ী', country: 'ভিসা অনুযায়ী', tourism: 'ভ্রমণ অনুযায়ী', publication: 'কাজ অনুযায়ী', city: 'উদ্দেশ্য অনুযায়ী' },
    all: 'সব', reset: 'ফিল্টার মুছুন', country: 'সব দেশ', byCountry: 'দেশ অনুযায়ী', byRegion: 'অঞ্চল অনুযায়ী', search: 'তালিকায় খুঁজুন',
    noMatch: 'এই ফিল্টারে কিছু নেই।', every: { university: 'সব বিশ্ববিদ্যালয়', company: 'সব কোম্পানি', country: 'সব দেশ', tourism: 'সব গন্তব্য', publication: 'সব প্রকাশনা', city: 'সব শহর' },
    limits: { university: 'বিশ্ববিদ্যালয়ে বাংলাদেশি শিক্ষার্থীদের বাধা', company: 'সেবা বাংলাদেশে বন্ধ বা সীমিত', country: 'দেশে বাংলাদেশিদের ভিসায় বাধা', publication: 'অনুদান ও প্ল্যাটফর্মে বাংলাদেশিদের বাধা', city: 'শহরে বাংলাদেশিদের বাধা' },
    grouped: 'কী কী বন্ধ, সেভাবে সাজানো', here: (n: string) => n, shut: 'পুরোপুরি বন্ধ', reopened: 'আবার খোলা', none: 'রিপোর্ট নেই',
    passport: 'গন্তব্যে এই পাসপোর্টে দূতাবাসে যেতে হয় না', access: { 'visa-free': 'ভিসা ছাড়া', voa: 'অন অ্যারাইভাল', evisa: 'ই-ভিসা' }, reported: 'বাধার রিপোর্ট আছে',
    tiny: (n: string) => `${n}টি গন্তব্য মানচিত্রে আঁকার জন্য খুব ছোট। নিচের তালিকায় সব আছে।`, reportedAs: 'রিপোর্ট অনুযায়ী',
    noReports: 'রিপোর্ট নেই মানে আমাদের কাছে বাধার কোনো তথ্য নেই। আবেদন বা টাকা দেওয়ার আগে যাচাই করুন।', world: 'বিশ্ব মানচিত্র', results: 'ফলাফল', result: 'ফলাফল',
    ask: { signup: 'অ্যাকাউন্ট খুলতে দেয় না', pay: 'পেমেন্ট নেয় না', getpaid: 'টাকা দেয় না', jobs: 'নিয়োগ', publish: 'প্রকাশ করে না', attend: 'অংশগ্রহণে বাধা', fund: 'অনুদান দেয় না' },
  },
}

// Services and grants are mostly standing facts with no start date, so they open with what is blocked, not when.
const undatedCategories: Category[] = ['company', 'publication']

function Category() {
  const data = Route.useLoaderData()
  return <CategoryPage key={data.category} data={data} />
}

function CategoryPage({ data }: { data: CategoryPayload }) {
  const lang = useLang()
  const t = dict[lang]
  const w = words[lang]
  const { category, list, study, travel, rows, map } = data
  const params = Route.useSearch()
  const query: Filters = useHydrated() ? params : {}
  const navigate = Route.useNavigate()
  const [text, setText] = useState('')
  const field = rowsByCategory[category].find(r => r === query.field)
  const region = rows?.byRegion?.find(r => r.region === query.region)
  const update = (patch: Filters) => void navigate({ search: { ...query, ...patch }, resetScroll: false })
  function reset() {
    setText('')
    void navigate({ search: {}, resetScroll: false })
  }

  const countryOptions = new Map<string, string>()
  for (const item of list) {
    if (item.country && item.countryName) countryOptions.set(item.country, item.countryName[lang])
  }
  const country = query.country && countryOptions.has(query.country) && (!region || region.codes.includes(query.country)) ? query.country : undefined
  const scoped = list.filter(i => (!country || i.country === country) && (!region || (i.country && region.codes.includes(i.country))))
  const counts = statusCounts(scoped, field)
  const term = text.trim().toLowerCase()
  const matches = scoped.filter(item =>
    (!query.status || resultStatus(item, field) === query.status) &&
    (!term || [item.name, item.nameBn, item.domain, item.city !== item.name ? item.city : undefined, item.countryName?.en, item.countryName?.bn]
      .some(value => value?.toLowerCase().includes(term))),
  )
  if (field) matches.sort((a, b) => severity[resultStatus(b, field)] - severity[resultStatus(a, field)])
  const filtered = field || query.status || region || country || term
  const byHref = new Map(list.map(i => [i.href, i]))
  const inScope = new Set(scoped.map(i => i.href))
  const statusOf = (dot: { href: string }): Status | 'dim' | null => {
    const item = byHref.get(dot.href)
    if (!item) return null
    const status = resultStatus(item, field)
    return !inScope.has(dot.href) || (query.status && query.status !== status) ? 'dim' : status
  }
  const undated = undatedCategories.includes(category)
  const countries = study?.byCountry
  // The full list folds places nobody reported on into a grid. Any search or status filter shows them as rows.
  const quiet = query.status || term ? [] : matches.filter(i => resultStatus(i, field) === 'none')
  const shown = matches.filter(i => !quiet.includes(i))
  const abroad = map?.code ? list.filter(i => i.country && i.country !== map.code) : []

  return (
    <section className="atlas category-page">
      <div className="category-top">
        <h1 className="an">{categoryLabel[lang][category]}</h1>
        <span className="lab">{t.asOf} {fmtDate(TODAY, lang)}</span>
      </div>
      {travel?.passport && category === 'tourism'
        ? <PassportHero passport={travel.passport} limited={counts.shut + counts.restricted} lang={lang} />
        : category !== 'tourism' && (
          <div className={map?.code || undated ? 'fig' : 'fig solo'}>
            <div>
              <p className={counts.shut + counts.restricted ? 'an fig-num' : 'an fig-num good'}>{num(counts.shut + counts.restricted, lang)}<small>/{num(scoped.length, lang)}</small></p>
              <p className="an fig-line">{w.limits[category]}{field && ` · ${rowLabel[lang][field]}`}</p>
              <Legend list={scoped.map(i => resultStatus(i, field))} lang={lang} />
              {map?.code && map.name && <dl className="facts">
                <div><dt className="an">{num(list.length - abroad.length, lang)}</dt><dd>{w.here(map.name[lang])}</dd></div>
                <div><dt className="an">{num(data.counts.shut, lang)}</dt><dd>{w.shut}</dd></div>
                <div><dt className="an">{num(data.counts.reopened, lang)}</dt><dd>{w.reopened}</dd></div>
              </dl>}
            </div>
            {map?.code && map.name && <CountryMap map={map.place} title={`${map.name[lang]}: ${num(map.place.dots.length, lang)}`} statusOf={statusOf} lang={lang} />}
            {undated && <AreaBars category={category} list={scoped} title={w.ask} lang={lang} />}
          </div>
        )}
      {!undated && !map?.code && (
        <Suspense fallback={<div className="world" style={{ aspectRatio: '945 / 400' }} />}>
          <WorldAtlas lang={lang} title={`${w.world}: ${categoryLabel[lang][category]}`} map={map?.place} statusOf={statusOf} tiny={n => w.tiny(num(n, lang))} fills={map ? undefined : worldFills(scoped, travel, field, query.status, lang)} />
        </Suspense>
      )}
      {travel?.passport && <PassportKey lang={lang} />}
      {undated
        ? <section className="sect"><h2 className="an">{w.grouped}</h2><PatternWall category={category} list={list} lang={lang} /></section>
        : <CategoryWave tracks={scoped.map(i => i.track)} field={field} lang={lang} />}
      {travel && <PassportAccess data={travel} list={list} lang={lang} />}

      <div className="pair">
        <section className="sect">
          <h2 className="an">{w.areas[category]}</h2>
          <div role="group" aria-label={w.areas[category]}>
            <FilterBar title={w.all} list={scoped} selected={!field} onSelect={() => update({ field: undefined })} lang={lang} />
            {rowsByCategory[category].map(row => (
              <FilterBar key={row} title={rowLabel[lang][row]} list={scoped} field={row} selected={field === row}
                onSelect={() => update({ field: field === row ? undefined : row })} lang={lang} />
            ))}
          </div>
        </section>
        {rows?.byRegion && (
          <section className="sect" role="group" aria-label={w.byRegion}>
            <h2 className="an">{w.byRegion}</h2>
            {rows.byRegion.map(r => (
              <FilterBar key={r.region} title={regionLabels[lang][r.region]} field={field}
                list={list.filter(i => i.country && r.codes.includes(i.country))} selected={region === r}
                onSelect={() => update({ region: region === r ? undefined : r.region, country: undefined })} lang={lang} />
            ))}
          </section>
        )}
        {countries && (
          <section className="sect">
            <h2 className="an">{w.byCountry}</h2>
            {countries.slice(0, 5).map(countryFilter)}
            {countries.length > 5 && <details className="category-fold">
              <summary>{t.seeAll} · {num(countries.length, lang)}</summary>
              {countries.slice(5).map(countryFilter)}
            </details>}
            {study && <StudentVisas data={study} lang={lang} />}
          </section>
        )}
      </div>

      <section className="sect" id="list">
        <div className="sect-top">
          <h2 className="an">{w.every[category]}{field && ` · ${rowLabel[lang][field]}`}</h2>
          {filtered && <button type="button" className="category-reset" onClick={reset}>{w.reset}</button>}
        </div>
        <div className="category-search">
          <input type="search" name="q" autoComplete="off" value={text} onChange={event => setText(event.target.value)} aria-label={w.search} placeholder={`${w.search}…`} />
          {countryOptions.size > 0 && (
            <select aria-label={w.country} value={country ?? ''} onChange={event => update({ country: event.target.value || undefined })}>
              <option value="">{w.country}</option>
              {Array.from(countryOptions).filter(([code]) => !region || region.codes.includes(code))
                .sort(([, a], [, b]) => a.localeCompare(b, 'en'))
                .map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </select>
          )}
        </div>
        <div className="category-status" role="group" aria-label={t.withReport}>
          {statuses.filter(s => counts[s] || s === query.status).map(s => (
            <button key={s} type="button" aria-pressed={s === query.status} onClick={() => update({ status: query.status === s ? undefined : s })}>
              <Glyph status={s} />{statusLabel[lang][s]} <b>{num(counts[s], lang)}</b>
            </button>
          ))}
          <span role="status">{num(matches.length, lang)} {matches.length === 1 ? w.result : w.results}</span>
        </div>
        <ListHead category={category} lang={lang} />
        {shown.map(item => {
          const name = nameIn(item, lang)
          const context = [
            item.city !== item.name ? item.city : undefined,
            category !== 'tourism' && category !== 'country' ? item.countryName?.[lang] : undefined,
          ].filter(Boolean).join(' · ')
          return <PlaceRow key={item.href} i={item} track={item.track} field={field} status={resultStatus(item, field)} context={context} lang={lang} />
        })}
        {!matches.length && <p className="quietly">{w.noMatch} <button type="button" onClick={reset} className="category-reset">{w.reset}</button></p>}
        {quiet.length > 0 && <div className="quiet-list">
          <h3 className="an">{statusLabel[lang].none} <span className="c2">{num(quiet.length, lang)}</span></h3>
          <p className="quietly">{w.noReports}</p>
          <div className="evisas">
            {quiet.map(i => <Link key={i.href} to="/{-$lang}/$category/$id" params={entryParams(i.href, lang)} search={{ field }}><Mark domain={i.domain} country={i.country} size={26} title={nameIn(i, lang)} />{nameIn(i, lang)}</Link>)}
          </div>
        </div>}
      </section>
    </section>
  )

  function countryFilter(c: { code: string; name: Record<Lang, string> }) {
    return <FilterBar key={c.code} title={c.name[lang]} flag={c.code} field={field} list={list.filter(i => i.country === c.code)} selected={country === c.code}
      onSelect={() => update({ country: country === c.code ? undefined : c.code })} lang={lang} />
  }
}

/** Reported limits win over the published rule: a country that offers eVisas but refuses them is drawn as refused. */
function worldFills(list: CategoryPayload['list'], travel: CategoryPayload['travel'], field: Row | undefined, only: Status | undefined, lang: Lang) {
  const fills: Partial<Record<string, Fill>> = {}
  for (const group of travel?.passport?.groups ?? []) for (const d of group.items) {
    fills[d.country] = { tone: group.access, title: `${lang === 'bn' ? d.nameBn : d.name} · ${words[lang].access[group.access]}${d.days ? ` · ${num(d.days, lang)}` : ''}` }
  }
  for (const i of list) {
    if (!i.country) continue
    const status = resultStatus(i, field)
    if (only && status !== only) continue
    const rule = fills[i.country]
    if (status === 'none') fills[i.country] = rule ? { ...rule, href: i.href } : travel ? undefined : { tone: 'none', title: `${nameIn(i, lang)} · ${statusLabel[lang].none}`, href: i.href }
    else fills[i.country] = { tone: status, title: `${nameIn(i, lang)} · ${statusLabel[lang][status]}`, href: i.href }
  }
  return fills
}

function PassportHero({ passport, limited, lang }: { passport: NonNullable<TravelBreakdownData['passport']>; limited: number; lang: Lang }) {
  const w = words[lang]
  const total = passport.groups.reduce((n, g) => n + g.items.length, 0)
  return (
    <div className="fig solo">
      <div>
        <p className="an fig-num good">{num(total, lang)}</p>
        <p className="an fig-line">{w.passport}</p>
        <dl className="facts">
          {passport.groups.map(g => <div key={g.access}><dt className="an">{num(g.items.length, lang)}</dt><dd>{w.access[g.access]}</dd></div>)}
          <div><dt className="an hot">{num(limited, lang)}</dt><dd>{w.reported}</dd></div>
        </dl>
      </div>
    </div>
  )
}

function PassportKey({ lang }: { lang: Lang }) {
  const w = words[lang]
  return (
    <p className="map-key">
      {(['visa-free', 'voa', 'evisa'] as const).map(a => <span key={a}><svg viewBox="0 0 13 13" aria-hidden="true"><rect className={`w-${a}`} width="13" height="13" rx="2" /></svg>{w.access[a]}</span>)}
      {(['shut', 'restricted'] as const).map(s => <span key={s}><Glyph status={s} size={13} />{w.reportedAs}: {statusLabel[lang][s]}</span>)}
    </p>
  )
}
