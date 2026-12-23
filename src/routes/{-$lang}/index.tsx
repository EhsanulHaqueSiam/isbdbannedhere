import { Link, createFileRoute, useHydrated } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { getHome, getExplorer, type Lite } from '../../data/api.ts'
import { TODAY } from '../../data/today.ts'
import { fields, filters, goals, pageSize, views, statuses, scopedItems, distribution, timeline, type Filters, type Goal, type ScopedItem, type Field } from '../../data/explorer.ts'
import type { ExploreItem, HomePayload } from '../../data/payloads.ts'
import { categories, rowsByCategory, type Category } from '../../data/rows.ts'
import { isLimited, months } from '../../data/derive.ts'
import { search } from '../../lib/search.ts'
import '../../home.css'
import { ReceiptForm } from '../../components/ReceiptForm.tsx'
import { Bar, Waffle } from '../../components/Viz.tsx'
import { WorldMap } from '../../components/WorldMap.tsx'
import { Flag, Glyph, Mark } from '../../components/ui.tsx'
import { Favicon } from '../../components/Post.tsx'
import { Icon } from '../../components/Icon.tsx'
import { useSend, useToast } from '../../components/ShareKit.tsx'
import { categoryLabel, dict, fmtDate, headline, monthName, rowLabel, phrase, placeName, statusLabel, type Lang } from '../../lib/i18n.ts'
import { num, shareText, storyTitle } from '../../lib/captions.ts'
import type { Status } from '../../data/derive.ts'
import { countrySlug } from '../../lib/places.ts'
import { langOf, langParam, useLang } from '../../lib/lang.ts'
import { slugOf } from '../../data/rows-slug.ts'
import { SITE, seo } from '../../lib/site.ts'

export const Route = createFileRoute('/{-$lang}/')({
  validateSearch: filters,
  loader: () => getHome(),
  head: ({ params, loaderData }) => {
    const lang = langOf(params)
    const n = loaderData ? `${loaderData.totals.places} places` : 'Places'
    return seo({
      path: '/',
      lang,
      title: lang === 'bn' ? 'বাংলাদেশ কি এখানে নিষিদ্ধ? যেখানে বাংলাদেশিরা এখন নিষিদ্ধ' : 'Is BD banned here? Visa, university and company bans on Bangladeshis',
      ogTitle: lang === 'bn' ? 'যেখানে বাংলাদেশিরা এখন নিষিদ্ধ।' : 'Where Bangladeshis are banned right now.',
      description: `${n} shut out or restrict Bangladeshis: visas, universities, companies, cities. Every entry links its sources. As of ${fmtDate(TODAY)}.`,
      jsonLd: [
        { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Is BD banned here?', url: `${SITE}/`, inLanguage: ['en', 'bn'] },
        { '@context': 'https://schema.org', '@type': 'Dataset', name: 'Bans and restrictions on Bangladeshis', description: 'Universities, companies, cities, publications, tourist and work visas that shut out or restrict Bangladeshis, with dated sources. CC BY 4.0.', url: `${SITE}/`, license: 'https://creativecommons.org/licenses/by/4.0/', creator: { '@type': 'Organization', name: 'Is BD banned here?' }, dateModified: TODAY, distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/rss+xml', contentUrl: `${SITE}/feed.xml` }] },
      ],
    })
  },
  component: Home,
})

type Story = HomePayload['stories'][number]
const mixedBn = 'বন্ধ বা সীমিত।'
const words = {
  en: {
    question: 'What are you checking?', category: 'All categories', where: 'All countries',
    study: 'Study abroad', travel: 'Travel', remote: 'Remote work', work: 'Work abroad',
    overview: 'Overview', map: 'Map', history: 'History', field: 'All activities', results: 'Results',
    tracked: 'tracked', limited: 'Shut out or restricted', breakdown: 'By category', activities: 'By activity',
    reset: 'Reset', prev: 'Previous', next: 'Next', more: 'Show all', less: 'Show fewer', receipts: 'See sources',
    none: 'No reports means we have no evidence of a restriction. Check directly before making plans.',
    noMatch: 'No matching records. Try a different country or activity.', global: 'Global services',
    destination: 'Passport access', changes: 'Reported changes', reopened: 'reopenings', new: 'new or extended limits',
    places: 'places limit access for Bangladeshis', item: 'place limits access for Bangladeshis',
    whereLimited: 'Countries with reported limits', trend: 'Places with limits at month end', byCountry: 'By country',
    loading: 'Loading records…', retry: 'Could not load records. Try again', limitedOf: 'Limited / tracked',
    summary: 'Each place counts once, by its strictest matching status.', historyNote: 'This month runs through today. Select a month for the reports behind it.',
    undated: (n: string, y: string) => `${n} more are reported only as “${y}”, so they are left out.`,
    source: 'Source', watch: 'Check entry and transit reports before booking.', noChanges: 'No changes reported this month.',
    mapNote: 'The map marks countries with at least one matching restriction. Global services have no location.',
    passportOnly: 'Only the passport rules are listed for this destination.', days: 'days',
    labels: { 'visa-free': 'Visa-free', voa: 'Visa on arrival', evisa: 'eVisa' },
  },
  bn: {
    question: 'কী জানতে চান?', category: 'সব ধরন', where: 'সব দেশ',
    study: 'বিদেশে পড়াশোনা', travel: 'ভ্রমণ', remote: 'ঘরে বসে কাজ', work: 'বিদেশে কাজ',
    overview: 'এক নজরে', map: 'মানচিত্র', history: 'ইতিহাস', field: 'সব কাজ', results: 'ফলাফল',
    tracked: 'তালিকাভুক্ত', limited: 'বন্ধ বা সীমিত', breakdown: 'ধরন অনুযায়ী', activities: 'কাজ অনুযায়ী',
    reset: 'সব মুছুন', prev: 'আগের', next: 'পরের', more: 'সব দেখুন', less: 'কম দেখুন', receipts: 'প্রমাণ দেখুন',
    none: 'রিপোর্ট নেই মানে বাধার তথ্য পাওয়া যায়নি। সিদ্ধান্তের আগে সরাসরি যাচাই করুন।',
    noMatch: 'কোনো তথ্য মেলেনি। অন্য দেশ বা কাজ বেছে দেখুন।', global: 'আন্তর্জাতিক সেবা',
    destination: 'পাসপোর্টে ভ্রমণ', changes: 'পরিবর্তনের খবর', reopened: 'আবার খোলা', new: 'নতুন বা বর্ধিত বাধা',
    places: 'জায়গায় বাংলাদেশিদের প্রবেশ বা সেবা সীমিত', item: 'জায়গায় বাংলাদেশিদের প্রবেশ বা সেবা সীমিত',
    whereLimited: 'যেসব দেশে বাধার খবর আছে', trend: 'মাস শেষে বন্ধ বা সীমিত জায়গা', byCountry: 'দেশ অনুযায়ী',
    loading: 'তথ্য আসছে…', retry: 'তথ্য আসেনি। আবার চেষ্টা করুন', limitedOf: 'সীমিত / মোট',
    summary: 'প্রতি জায়গার প্রযোজ্য সবচেয়ে কঠোর অবস্থা একবার গণনা করা হয়েছে।', historyNote: 'চলতি মাসের হিসাব আজ পর্যন্ত। রিপোর্ট দেখতে মাস বাছুন।',
    undated: (n: string, y: string) => `আরও ${n}টির রিপোর্টে শুধু “${y}” লেখা, তাই এখানে নেই।`,
    source: 'সূত্র', watch: 'বুকিংয়ের আগে প্রবেশ ও ট্রানজিটের রিপোর্ট দেখুন।', noChanges: 'এই মাসে পরিবর্তনের রিপোর্ট নেই।',
    mapNote: 'অন্তত একটি প্রযোজ্য বাধা আছে এমন দেশ চিহ্নিত। আন্তর্জাতিক সেবার নির্দিষ্ট দেশ নেই।',
    passportOnly: 'এই গন্তব্যের জন্য শুধু পাসপোর্টের নিয়ম জানা আছে।', days: 'দিন',
    labels: { 'visa-free': 'ভিসা ছাড়া', voa: 'অন অ্যারাইভাল', evisa: 'ই-ভিসা' },
  },
}

const symbols: Record<Goal, string> = {
  study: 'M2 9 12 4l10 5-10 5L2 9Zm4 2v5q6 5 12 0v-5m4-2v7',
  travel: 'm3 8 8 2 5-6c3-3 6-2 4 2l-5 6 3 8-2 1-5-6-5 4-2-1 2-4-5-4Z',
  remote: 'M4 5h16v12H4zM2 20h20M9 9l-2 2 2 2m6-4 2 2-2 2',
  work: 'M3 7h18v13H3zM9 7V4h6v3M3 11q9 5 18 0M12 12v3',
}
function topic(k: Category, lang: Lang) {
  if (k === 'country') return lang === 'en' ? 'Visas' : 'ভিসা'
  if (k === 'publication') return lang === 'en' ? 'Grants & media' : 'অনুদান ও প্রকাশনা'
  return categoryLabel[lang][k]
}
function fieldLabel(f: Field, lang: Lang) {
  const en = lang === 'en'
  if (f.category === 'country' && f.row === 'work') return en ? 'Work visa' : 'কাজের ভিসা'
  if (f.category === 'city') return (en ? 'City · ' : 'শহর · ') + rowLabel[lang][f.row]
  if (f.row === 'getpaid') return f.category === 'company' ? (en ? 'Receive payments' : 'টাকা গ্রহণ') : (en ? 'Creator payouts' : 'কনটেন্ট থেকে আয়')
  if (f.row === 'jobs') return en ? 'Hiring' : 'নিয়োগ'
  return rowLabel[lang][f.row]
}

function Home() {
  const data = Route.useLoaderData()
  const lang = useLang()
  const w = words[lang]
  const t = dict[lang]
  const params = Route.useSearch()
  const q: Filters = useHydrated() ? params : {}
  const navigate = Route.useNavigate()
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const [index, setIndex] = useState<ExploreItem[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  const view = q.view ?? 'overview'
  const needsIndex = Boolean(q.goal || q.cat || q.country || q.page || q.status || query || view !== 'overview')
  useEffect(() => {
    if (!needsIndex || index) return
    let current = true
    setFailed(false)
    void getExplorer().then(result => {
      if (current && result) setIndex(result)
      else if (current) setFailed(true)
    }, () => { if (current) setFailed(true) })
    return () => { current = false }
  }, [needsIndex, index, attempt])

  function change(patch: Filters, hash = '') {
    void navigate({ search: { ...q, page: undefined, ...patch }, hash, resetScroll: false })
  }
  function reset(goal?: Goal) {
    setQuery('')
    void navigate({ search: { goal }, resetScroll: false })
  }
  const base = useMemo(() => index ? scopedItems(index, { goal: q.goal, focus: q.focus, cat: q.cat }) : [], [index, q.goal, q.focus, q.cat])
  const codes = new Set(index ? base.flatMap(i => i.country ? [i.country] : []) : Object.keys(data.names))
  const names = { ...data.names }
  if (q.goal === 'travel') for (const d of data.passport.destinations) {
    codes.add(d.country)
    names[d.country] ??= { en: d.name, bn: d.nameBn ?? d.name }
  }
  if (q.country) codes.add(q.country)
  const countryName = (c: string) => names[c]?.[lang] ?? c
  const countries = [...codes].sort((a,b) => countryName(a).localeCompare(countryName(b), lang))
  const selected = q.country ? base.filter(i => i.country === q.country) : base
  const matches = term ? search(selected, query, selected.length) : selected
  const goalsFields = fields.filter(f => f.goal === q.goal)
  const travel = q.goal === 'travel' || q.cat === 'tourism'
  const passport = travel && data.passport.destinations.find(d => q.country
    ? d.country === q.country
    : term && [d.name, d.nameBn, d.country].some(name => name?.toLowerCase() === term))
  const advisory = passport && index?.find(i => i.category === 'tourism' && i.country === passport.country && i.status !== 'none')

  const dirty = needsIndex
  const apply = (patch: Filters) => { setQuery(''); change({ status: undefined, month: undefined, ...patch }) }

  return (
    <>
      <div className="explore">
        <div className="ex-title">
          <h1 className="an">{w.question}</h1>
          <span className="lab"><span>{t.asOf} </span><time dateTime={TODAY}>{fmtDate(TODAY,lang)}</time></span>
        </div>
        <div className="ex-goals" role="group" aria-label={w.question}>
          {goals.map(g => <button type="button" key={g} aria-pressed={q.goal === g} onClick={() => reset(q.goal === g ? undefined : g)}>
            <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={symbols[g]} /></svg>
            {w[g]}
          </button>)}
        </div>
        <div className="ex-controls">
          <label className="ex-search">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
            <input type="search" name="place" autoComplete="off" value={query} onChange={e => {setQuery(e.target.value); if (q.page || q.status) change({ status: undefined })}} aria-label={t.search} placeholder={t.search} />
          </label>
          {q.goal ? <select value={q.focus ?? ''} aria-label={w.activities} onChange={e => apply({ focus: e.target.value || undefined })}>
            <option value="">{w.field}</option>
            {goalsFields.map(f => <option key={f.key} value={f.key}>{fieldLabel(f,lang)}</option>)}
          </select> : <select value={q.cat ?? ''} aria-label={w.category} onChange={e => apply({ cat: categories.find(c => c === e.target.value), country: undefined })}>
            <option value="">{w.category}</option>
            {categories.map(c => <option key={c} value={c}>{topic(c,lang)}</option>)}
          </select>}
          {countries.length > 0 && <select aria-label={w.where} value={q.country ?? ''} onChange={e => apply({ country: e.target.value || undefined })}>
            <option value="">{w.where}</option>
            {countries.map(c => <option key={c} value={c}>{countryName(c)}</option>)}
          </select>}
        </div>
        <div className="ex-tabs">
          {views.map(v => <button key={v} aria-pressed={v === view} onClick={() => change({ view: v, month: undefined, status: undefined })}>{w[v]}</button>)}
          {dirty && <button className="ex-reset" onClick={() => reset()}>{w.reset}</button>}
        </div>
        {travel && <div className="ex-pass">
          {passport && <span><Flag code={passport.country}/> {countryName(passport.country)} · {w.labels[passport.access]}{passport.days != null && ' · ' + num(passport.days,lang) + ' ' + w.days}. {w.watch} <a href={data.passport.source.url} rel="noreferrer">{w.source} ↗</a>
            {advisory && <Link className="ex-advisory" to="/{-$lang}/$category/$id" params={{lang:langParam(lang), category:'tourism', id:advisory.id}}>
              <Glyph status={advisory.status}/> {topic('tourism',lang)} · {statusLabel[lang][advisory.status]} →
            </Link>}
          </span>}
          <Link to="/{-$lang}/$category" params={{ lang:langParam(lang), category:'tourism' }} hash="passport">{w.destination} · {num(data.passport.destinations.length,lang)} →</Link>
        </div>}
        {needsIndex && !index ? <p className="ex-note" role="status">{failed ? <button onClick={() => retry(attempt+1)}>{w.retry}</button> : w.loading}</p> :
          <ExploreBody data={data} lang={lang} q={q} matches={matches} index={index} query={query} change={change} passportOnly={Boolean(passport && !matches.length)} reset={reset}/>}
      </div>
      <div className="dgrid">
        <section className="pad">
          <h2 className="an" style={{ fontSize: 26 }}>{t.latest}</h2>
          {data.stories.map((st, i) => <StoryRow key={i} st={st} lang={lang} />)}
        </section>
        <section className="pad" id="send"><ReceiptForm lang={lang} /></section>
      </div>
    </>
  )
}

type Change = (patch: Filters, hash?: string) => void
type Result = Lite & { field?: Field['row']; history?: ExploreItem['history'] }

function ExploreBody({ data, lang, q, matches, index, query, change, passportOnly, reset }: {
  data: HomePayload; lang: Lang; q: Filters; matches: ScopedItem[]; index?: ExploreItem[]; query: string
  change: Change; passportOnly: boolean; reset: () => void
}) {
  const w = words[lang]
  const view = q.view ?? 'overview'
  const counts = distribution(matches)
  if (!index) for (const tile of data.tiles) {
    for (const s of statuses) counts[s] += s === 'none' ? tile.total - tile.reported : tile[s]
  }
  const limited = counts.shut + counts.restricted
  const total = index ? matches.length : data.tracked
  const filtered = q.status ? matches.filter(i => i.status === q.status) : matches
  const size = index ? filtered.length : total
  const pages = Math.max(1, Math.ceil(size / pageSize))
  const page = Math.min(pages, q.page ?? 1)
  const rows: Result[] = index ? filtered.slice((page-1)*pageSize, page*pageSize) : data.first
  const desc = statuses.map(s => num(counts[s],lang) + ' ' + statusLabel[lang][s]).join(', ')
  const choose = (s?: Status) => change({ status: s === q.status ? undefined : s }, 'every')
  const focus = fields.find(f => f.key === q.focus)
  const byActivity = q.goal && index && !query.trim() ? fields.filter(f => f.goal === q.goal).map(f => {
    const list = index.filter(i => i.category === f.category && (!q.country || q.country === i.country))
    const tally = distribution(list.map(i => ({ status: i.history[f.row]?.at(-1) ?? 'none' })))
    return { f, tally, total: list.length }
  }).filter(a => a.total) : []
  const categoriesShown = data.tiles.map(c => {
    const list = matches.filter(i => i.category === c.category)
    const tally = index ? distribution(list) : { ...c, none: c.total - c.reported }
    return { category: c.category, tally, total: index ? list.length : c.total, limited: tally.shut + tally.restricted }
  }).filter(c => c.total).sort((a,b) => b.limited-a.limited)
  const scope = focus ? fieldLabel(focus,lang) : q.goal ? w[q.goal] : q.cat ? topic(q.cat,lang) : ''
  const fmt = (n: number) => num(n,lang)
  const mostPlaces = Math.max(1, ...data.hubs.map(h => h.places))
  const hubRow = (h: HomePayload['hubs'][number]) => <Link key={h.code} to="/{-$lang}/in/$country" params={{lang:langParam(lang), country:h.slug}}>
    <span><Flag code={h.code}/> {data.names[h.code]?.[lang]}</span><i style={{width: h.places / mostPlaces * 100 + '%'}}/><b>{num(h.places,lang)}</b>
  </Link>
  const summary = <div className="ex-counts" role="group" aria-label={w.results}>
    {statuses.map(s => <button type="button" key={s} disabled={!counts[s] && q.status !== s} aria-pressed={q.status === s} onClick={() => choose(s)}>
      <span><Glyph status={s} size={15}/>{statusLabel[lang][s]}</span><b className="an">{fmt(counts[s])}</b>
    </button>)}
  </div>
  const narrow = Boolean(query.trim()) || total <= 5
  const unreported = counts.none === total
  if (!total) return <div className="ex-empty" role="status">{passportOnly ? w.passportOnly : w.noMatch} <button onClick={() => reset()}>{w.reset}</button></div>

  return <>
    {view === 'overview' && (narrow || unreported) && counts.none > 0 && (
      <p className="ex-note">{unreported && <strong>{scope} · {statusLabel[lang].none}. </strong>}{w.none}</p>
    )}
    {view === 'overview' && !narrow && !unreported && <>
      <div className="ex-summary">
        <div className={limited ? "ex-big" : "ex-big neutral"}>
          <b className="an">{fmt(limited)}</b>
          <h2 className="an">{scope || query || q.country ? w.limited : limited === 1 ? w.item : w.places}
            {scope && <small>{scope}</small>}
          </h2>
        </div>
        <div className="ex-marks">
          <Waffle counts={counts} label={desc}/>
          <div className="lab"><span>{fmt(total)} {w.tracked}</span><span>{fmt(data.totals.sources)} {lang === 'en' ? 'sources sitewide' : 'মোট সূত্র'}</span></div>
        </div>
      </div>
      {summary}
      <p className="ex-note">{w.summary}{counts.none > 0 && ' ' + w.none}</p>
    </>}
    {view === 'map' && <MapView list={matches} data={data} lang={lang} q={q} change={change} />}
    {view === 'history' && <History list={matches} lang={lang} q={q} change={change}/>}
    <div className={'ex-lower' + (view !== 'overview' || query.trim() ? ' single' : '') + (narrow ? ' narrow' : '')}>
      {view === 'overview' && !query.trim() && <section>
        <div className="ex-line"><h2 className="an">{byActivity.length ? w.activities : w.breakdown}</h2><span className="lab">{w.limitedOf}</span></div>
        {byActivity.length ? byActivity.map(({f,tally,total}) =>
          <button key={f.key} className="ex-rank" aria-pressed={q.focus === f.key} onClick={() => change({ focus: q.focus === f.key ? undefined : f.key, status: undefined })}>
            <span>{fieldLabel(f,lang)}</span><Breakdown counts={tally} total={total} lang={lang}/>
          </button>
        ) : categoriesShown.map(c =>
          <Link className="ex-rank" key={c.category} to="/{-$lang}/$category" params={{ lang:langParam(lang),category:slugOf[c.category] }} search={{country:q.country}}>
            <span>{topic(c.category,lang)}</span><Breakdown counts={c.tally} total={c.total} lang={lang}/>
          </Link>
        )}
        {byActivity.length > 0 && <div className="ex-links">{categoriesShown.map(c =>
          <Link key={c.category} to="/{-$lang}/$category" params={{lang:langParam(lang),category:slugOf[c.category]}} search={{field:focus?.row, country:q.country}}>{topic(c.category,lang)} →</Link>
        )}</div>}
        {!q.country && !q.goal && !q.cat && <div className="ex-hubs">
          <div className="ex-line"><h2 className="an">{w.byCountry}</h2><span className="lab">{lang === 'en' ? 'Places reported' : 'রিপোর্ট আছে'}</span></div>
          <div className="ranks">
            {data.hubs.slice(0,8).map(hubRow)}
            <details><summary>{w.more} · {num(data.hubs.length,lang)}</summary>{data.hubs.slice(8).map(hubRow)}</details>
          </div>
        </div>}
        {q.country && matches.some(i => i.sources) && <Link className="ex-country-link" to="/{-$lang}/in/$country" params={{lang:langParam(lang),country:countrySlug(q.country)}}><Flag code={q.country}/> {data.names[q.country]?.[lang]} →</Link>}
      </section>}
      <section id="every" aria-live="polite">
        <div className="ex-line">
          <h2 className="an">{w.results} <span>{fmt(size)}</span></h2>
          <select aria-label={lang === 'en' ? 'Status' : 'অবস্থা'} value={q.status ?? ''} onChange={e => choose(statuses.find(s => s === e.target.value))}>
            <option value="">{lang === 'en' ? 'All statuses' : 'সব অবস্থা'}</option>
            {statuses.map(s => <option key={s} value={s}>{statusLabel[lang][s]} · {fmt(counts[s])}</option>)}
          </select>
        </div>
        {rows.map(i => <ResultRow key={i.href} i={i} lang={lang} expand={narrow && !focus} goal={q.goal} />)}
        {!size && <button className="ex-note" onClick={() => choose()}>{w.noMatch} {w.reset}</button>}
        {pages > 1 && <nav className="ex-pages" aria-label={w.results}>
          <button disabled={page === 1} onClick={() => change({ page: page-1 }, 'every')}>← {w.prev}</button>
          <span className="lab">{fmt(page)} / {fmt(pages)}</span>
          <button disabled={page === pages} onClick={() => change({ page: page+1 }, 'every')}>{w.next} →</button>
        </nav>}
      </section>
    </div>
  </>
}

function Breakdown({ counts, total, lang }: { counts: Record<Status,number>; total: number; lang: Lang }) {
  const label = statuses.filter(s => counts[s]).map(s => statusLabel[lang][s] + ' ' + num(counts[s],lang)).join(', ')
  return <>
    <Bar counts={counts} label={label}/>
    <strong>{num(counts.shut + counts.restricted,lang)} <small>/ {num(total,lang)}</small></strong>
  </>
}

function ResultRow({ i, lang, expand, goal }: { i: Result; lang: Lang; expand: boolean; goal?: Goal }) {
  const category = slugOf[i.category]
  const display = lang === 'bn' && i.nameBn ? i.nameBn : placeName(i)
  const params = { lang:langParam(lang), category, id:i.id }
  const relevant = goal ? fields.filter(f => f.goal === goal && f.category === i.category).map(f => f.row) : rowsByCategory[i.category]
  return <div><Link className="ex-result" to="/{-$lang}/$category/$id" params={params} search={{field:i.field}}>
    <Mark domain={i.domain} country={i.country} title={display} size={28}/>
    <span><b>{display}</b><small>{topic(i.category,lang)}{i.field ? ' · ' + rowLabel[lang][i.field] : i.city && i.city !== i.name ? ' · ' + i.city : ''}</small></span>
    <span className="ex-state"><Glyph status={i.status}/>{statusLabel[lang][i.status]}</span>
  </Link>
    {expand && i.history && relevant.length > 1 && <div className="ex-detail">
      {relevant.map(row => {
        const status = i.history?.[row]?.at(-1) ?? 'none'
        return <Link key={row} to="/{-$lang}/$category/$id" params={params} search={{field:row}}>
          <span>{rowLabel[lang][row]}</span>
          <span className="ex-state"><Glyph status={status}/>{statusLabel[lang][status]}</span>
        </Link>
      })}
    </div>}
  </div>
}

function MapView({list, data, lang, q, change}: {list: ScopedItem[]; data: HomePayload; lang: Lang; q: Filters; change: Change}) {
  const w = words[lang]
  const [all, setAll] = useState(false)
  const names = Object.fromEntries(Object.entries(data.names).map(([k,v]) => [k,v[lang]]))
  const groups = new Map<string, ScopedItem[]>()
  for (const i of list) {
    const code = i.country ?? ''
    const items = groups.get(code) ?? []
    items.push(i)
    groups.set(code,items)
  }
  const ranked = [...groups].map(([code,items]) => {
    const counts = distribution(items)
    return { code, counts, total:items.length, limited:counts.shut+counts.restricted }
  }).sort((a,b) => b.limited-a.limited || b.total-a.total)
  const affected = ranked.filter(r => r.code && r.limited).map(r => r.code)
  const hasLocations = ranked.some(r => r.code)
  const title = num(affected.length,lang) + ' ' + w.whereLimited
  return <div className="ex-atlas">
    <div>
      <h2 className="an">{hasLocations ? title : w.global}</h2>
      {hasLocations && <WorldMap banned={affected} names={names} lang={lang} title={title} viewBox="0 0 1000 440" filters={q}/>}
      <p className="ex-note">{hasLocations ? w.mapNote : lang === 'en' ? 'These services have no country assigned. Check each service below.' : 'এই সেবাগুলোর জন্য নির্দিষ্ট দেশ নেই। নিচে প্রতিটি সেবা দেখুন।'}</p>
    </div>
    <section>
      <div className="ex-line"><h3 className="an">{hasLocations ? w.byCountry : w.results}</h3><span className="lab">{w.limitedOf}</span></div>
      {ranked.slice(0,all ? undefined : 6).map(({code,counts,total}) => <button key={code} className="ex-rank" disabled={!code} aria-pressed={q.country === code}
        onClick={() => change({country:q.country === code ? undefined : code,status:undefined}, 'every')}>
        <span><Flag code={code}/> {code ? names[code] : w.global}</span><Breakdown counts={counts} total={total} lang={lang}/>
      </button>)}
      <div className="ex-key">{statuses.filter(s => list.some(i => i.status === s)).map(s =>
        <span key={s}><Glyph status={s} size={12}/>{statusLabel[lang][s]}</span>)}</div>
      {ranked.length > 6 && <button className="ex-more" onClick={() => setAll(!all)}>{all ? w.less : w.more + ' · ' + num(ranked.length,lang)}</button>}
    </section>
  </div>
}

function History({ list, lang, q, change }: {list: ScopedItem[];lang:Lang;q:Filters;change:Change}) {
  const w = words[lang]
  const dates = months(TODAY)
  const series = timeline(list,dates)
  const max = Math.max(1,...series.map(d => d.shut + d.restricted))
  const undated = list.filter(i => i.dating === 'year' && isLimited(i.status)).length
  const selected = series.find(d => d.month === q.month) ?? series.at(-1)
  if (!selected) return null
  const actions = lang === 'en'
    ? { paused:'Paused', extended:'Extended', restricted:'Restricted', reopened:'Reopened', denied:'Denied', unavailable:'Unavailable' }
    : { paused:'বন্ধ', extended:'মেয়াদ বাড়ানো', restricted:'সীমিত', reopened:'আবার খোলা', denied:'অস্বীকার', unavailable:'অনুপলব্ধ' }
  return <section className="ex-history">
    <div className="ex-line"><h2 className="an">{w.trend}</h2><span className="lab">{fmtDate(dates[0],lang)} → {fmtDate(TODAY,lang)}</span></div>
    <div className="ex-hist">
      {series.map(({month,shut,restricted}) => <button key={month} aria-pressed={selected.month === month} onClick={() => change({month})}
        aria-label={fmtDate(month,lang) + ' · ' + num(shut + restricted,lang) + ' ' + w.limited}>
        <span style={{height: (shut + restricted) / max * 80 + '%'}}><b>{num(shut + restricted,lang)}</b><i className="restricted" style={{flexGrow:restricted}}/><i className="shut" style={{flexGrow:shut}}/></span>
        <small>{monthName(Number(month.slice(5)),lang)}</small>
      </button>)}
    </div>
    <p className="ex-note">{w.historyNote}{undated > 0 && ' ' + w.undated(num(undated,lang), num(Number(TODAY.slice(0,4)),lang))}</p>
    <div className="ex-events">
      <h3>{fmtDate(selected.month,lang)}</h3><span>{num(selected.bans,lang)} {w.new}</span><span>{num(selected.reopened,lang)} {w.reopened}</span>
    </div>
    {selected.events.length ? <details key={selected.month} open={selected.events.length <= 5}>
      <summary>{w.changes} · {num(selected.events.length,lang)}</summary>
      {selected.events.map(({item,event},i) => <Link className="ex-change" key={i} to="/{-$lang}/$category/$id"
        params={{lang:langParam(lang),category:slugOf[item.category],id:item.id}} search={{field: fields.find(f => f.category === item.category && f.goal === q.goal && (!q.focus || q.focus === f.key) && (!event.rows.length || event.rows.includes(f.row)))?.row}}>
        <span className="lab">{fmtDate(event.date,lang)}</span>
        <span>{lang === 'bn' && item.nameBn ? item.nameBn : placeName(item)} · {topic(item.category,lang)}</span>
        <b>{actions[event.action]}</b>
      </Link>)}
    </details> : <p className="ex-note">{w.noChanges}</p>}
  </section>
}

/**
 * One story as a dated row: date in the marker hand, the name (or "25 UK universities") in Anton, the sentence with
 * its publisher, the status icon, and a share row that opens on tap.
 */
function StoryRow({ st, lang }: { st: Story; lang: Lang }) {
  const w = words[lang]
  const L = langParam(lang)
  const lead = st.items[0]!
  const many = st.count > 1
  const cat = lead.href.split('/')[1]!
  const storyItems = many ? Array.from({ length: st.count }, (_, idx) => st.items[idx] ?? lead) : st.items
  const story = { status: lead.status, category: lead.category, items: storyItems, place: st.country }
  // A cluster mixing bans and restrictions never reads "Banned." (DESIGN.md: never stronger than the data).
  const says = lang === 'bn' ? (st.mixed ? mixedBn : headline.bn[lead.status]) : `${phrase(lead.status, lead.category, many, st.mixed).replace(/^./, (x) => x.toUpperCase())}.`
  const name = many ? storyTitle(story, lang) : lang === 'bn' && lead.nameBn ? lead.nameBn : placeName(lead)
  const to = many ? { to: '/{-$lang}/$category' as const, params: { lang: L, category: cat } } : { to: '/{-$lang}/$category/$id' as const, params: { lang: L, category: cat, id: lead.id } }
  return (
    <details className="lrow-wrap">
      <summary style={{ listStyle: 'none', cursor: 'pointer' }}>
        <div className="lrow">
          <span className="mk hot">{fmtDate(st.date, lang)}</span>
          <span className="an nm">{name}</span>
          <span className="sen">{says} <span className="lab"><Favicon url={st.url ?? ''} publisher={st.publisher ?? ''} /> {st.publisher}</span></span>
          {many && <span className="logos">{st.items.map((it) => <Mark key={it.href} domain={it.domain} country={it.country} size={24} title={it.name} />)}</span>}
          <Glyph status={lead.status} size={22} />
        </div>
      </summary>
      <div className="lrow" style={{ borderTop: 0, paddingTop: 0 }}>
        <p className="clamp2" style={{ fontSize: 14, margin: 0, color: 'var(--c2)' }}>{lang === 'bn' && st.summaryBn ? st.summaryBn : st.summary}</p>
        <StoryActs st={st} lang={lang} path={many ? `/${cat}` : lead.href} link={<Link {...to} className="hb-ch ch-more" style={{ minHeight: 36, padding: '6px 10px', fontSize: 12 }}>{w.receipts} →</Link>} />
      </div>
    </details>
  )
}

/** WhatsApp, Facebook, copy, and the link to the receipts. Each channel opens in its own tab or app. */
function StoryActs({ st, lang, path, link }: { st: Story; lang: Lang; path: string; link: React.ReactNode }) {
  const { toast, say } = useToast()
  const s = shareText[lang]
  const lead = st.items[0]!
  const storyItems = st.count > 1 ? Array.from({ length: st.count }, (_, idx) => st.items[idx] ?? lead) : st.items
  const story = { status: lead.status, category: lead.category, items: storyItems, place: st.country }
  const en = st.mixed ? `${phrase(lead.status, lead.category, true, true)}.` : headline.en[lead.status]
  const text = `${storyTitle(story, 'bn')}: ${st.mixed ? mixedBn : headline.bn[lead.status]}\n${storyTitle(story, 'en')}: ${en}`
  const url = `${SITE || (typeof location === 'undefined' ? '' : location.origin)}${lang === 'bn' ? '/bn' : ''}${path}`
  const send = useSend({ lang, text, url, card: path.slice(1).replace('/', '-'), format: 'link', say })
  return (
    <div className="acts">
      {link}
      {(['whatsapp', 'facebook', 'copy'] as const).map((ch) => (
        <button key={ch} type="button" className={`hb-ch ch-${ch}`} onClick={() => void send(ch)}>
          <Icon name={ch} size={14} /><span>{ch === 'facebook' ? (lang === 'bn' ? 'ফেসবুক' : 'Facebook') : s.channels[ch]}</span>
        </button>
      ))}
      {toast}
    </div>
  )
}
