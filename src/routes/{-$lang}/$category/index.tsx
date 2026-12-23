import { parseCategory, slugOf } from '../../../data/rows-slug.ts'
import { rowsByCategory, type Category, type Row } from '../../../data/rows.ts'
import type { CategoryPayload, RegionKey } from '../../../data/payloads.ts'
import { TODAY } from '../../../data/today.ts'
import { SITE, breadcrumbs, ogImage, seo } from '../../../lib/site.ts'
import { Link, createFileRoute, notFound, useHydrated } from '@tanstack/react-router'
import { useState } from 'react'
import { getCategory } from '../../../data/api.ts'
import { severity, type Status } from '../../../data/derive.ts'
import { FilterBar, PassportAccess, StudentVisas, regionLabels, resultStatus, statusCounts } from '../../../components/AbroadViz.tsx'
import { Mark, StatusIcon, StatusTag } from '../../../components/ui.tsx'
import { categoryLabel, dict, fmtDate, rowLabel, statusLabel } from '../../../lib/i18n.ts'
import { num } from '../../../lib/captions.ts'
import { langOf, langParam, useLang } from '../../../lib/lang.ts'
import { statuses } from '../../../data/explorer.ts'
import '../../../category.css'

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
    limited: 'Shut out or restricted', split: 'Limited / tracked', all: 'All', reset: 'Reset filters',
    country: 'All countries', byCountry: 'By country', byRegion: 'By region', search: 'Search this list',
    overall: 'Strictest status', noMatch: 'No matches for these filters.', results: 'results',
    scope: { company: 'Services', university: 'Degrees', country: 'Visa types', tourism: 'Travel', publication: 'Activities', city: 'Purpose' },
  },
  bn: {
    limited: 'বন্ধ বা সীমিত', split: 'সীমিত / মোট', all: 'সব', reset: 'ফিল্টার মুছুন',
    country: 'সব দেশ', byCountry: 'দেশ অনুযায়ী', byRegion: 'অঞ্চল অনুযায়ী', search: 'তালিকায় খুঁজুন',
    overall: 'সবচেয়ে কঠোর অবস্থা', noMatch: 'এই ফিল্টারে কোনো ফল নেই।', results: 'ফলাফল',
    scope: { company: 'সেবা', university: 'ডিগ্রি', country: 'ভিসার ধরন', tourism: 'ভ্রমণ', publication: 'কার্যক্রম', city: 'উদ্দেশ্য' },
  },
}

function Category() {
  const data = Route.useLoaderData()
  return <CategoryList key={data.category} data={data} />
}

function CategoryList({ data }: { data: CategoryPayload }) {
  const lang = useLang()
  const t = dict[lang]
  const w = words[lang]
  const { category, list, study, travel, rows } = data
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

  const countries = study?.byCountry ?? rows?.byCountry
  const countryOptions = new Map<string, string>()
  for (const item of list) {
    if (item.country && item.countryName) countryOptions.set(item.country, item.countryName[lang])
  }
  const country = query.country && countryOptions.has(query.country) && (!region || region.codes.includes(query.country)) ? query.country : undefined
  const scoped = list.filter(i =>
    (!country || i.country === country) && (!region || (i.country && region.codes.includes(i.country))),
  )
  const counts = statusCounts(scoped, field)
  const term = text.trim().toLowerCase()
  const matches = scoped.filter(item =>
    (!query.status || resultStatus(item, field) === query.status) &&
    (!term || [item.name, item.nameBn, item.domain, item.city !== item.name ? item.city : undefined, item.countryName?.en, item.countryName?.bn]
      .some(value => value?.toLowerCase().includes(term))),
  )
  if (field) matches.sort((a, b) => severity[resultStatus(b, field)] - severity[resultStatus(a, field)])
  const filtered = field || query.status || region || country || term

  return (
    <section className="pad category-page">
      <div className="category-top">
        <h1 className="an">{categoryLabel[lang][category]}</h1>
        <span className="lab">{t.asOf} {fmtDate(TODAY, lang)}</span>
      </div>
      <div className="category-layout">
        <div>
          <div className="category-top">
            <h2 className="an">{w.scope[category]}</h2>
            <span className="lab">{w.split}</span>
          </div>
          <div role="group" aria-label={w.scope[category]}>
            <FilterBar title={w.all} list={scoped} selected={!field} onSelect={() => update({ field: undefined })} lang={lang} />
            {rowsByCategory[category].map(row => (
              <FilterBar key={row} title={rowLabel[lang][row]} list={scoped} field={row} selected={field === row}
                onSelect={() => update({ field: field === row ? undefined : row })} lang={lang} />
            ))}
          </div>
          {rows?.byRegion && (
            <div className="category-regions" role="group" aria-label={w.byRegion}>
              <h2 className="an">{w.byRegion}</h2>
              {rows.byRegion.map(r => (
                <FilterBar key={r.region} title={regionLabels[lang][r.region]} field={field}
                  list={list.filter(i => i.country && r.codes.includes(i.country))} selected={region === r}
                  onSelect={() => update({ region: region === r ? undefined : r.region, country: undefined })} lang={lang} />
              ))}
            </div>
          )}
          {countries && (
            <details className="category-fold">
              <summary>{w.byCountry} · {num(countries.length, lang)}</summary>
              {countries.map(c => (
                <FilterBar key={c.code} title={c.name[lang]} flag={c.code} field={field}
                  list={list.filter(i => i.country === c.code)} selected={country === c.code}
                  onSelect={() => update({ country: country === c.code ? undefined : c.code })} lang={lang} />
              ))}
            </details>
          )}
          {study && <StudentVisas data={study} lang={lang} />}
          {travel && <PassportAccess data={travel} list={list} lang={lang} />}
        </div>
        <div>
          <div className="category-top">
            <h2 className="an">{field ? rowLabel[lang][field] : w.overall}</h2>
            {filtered && <button type="button" className="category-reset" onClick={reset}>{w.reset}</button>}
          </div>
          <div className="category-search">
            <input type="search" name="q" autoComplete="off" value={text} onChange={event => setText(event.target.value)} aria-label={w.search} placeholder={w.search} />
            {countryOptions.size > 0 && (
              <select aria-label={w.country} value={country ?? ''} onChange={event => update({ country: event.target.value || undefined })}>
                <option value="">{w.country}</option>
                {Array.from(countryOptions).filter(([code]) => !region || region.codes.includes(code))
                  .sort(([, a], [, b]) => a.localeCompare(b, 'en'))
                  .map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </select>
            )}
          </div>
          <p className="category-summary">
            <strong>{num(counts.shut + counts.restricted, lang)} / {num(scoped.length, lang)}</strong> {w.limited}
          </p>
          <div className="category-status" role="group" aria-label={w.overall}>
            {statuses.filter(s => counts[s] || s === query.status).map(s => (
              <button key={s} type="button" aria-pressed={s === query.status} onClick={() => update({ status: query.status === s ? undefined : s })}>
                <span><StatusIcon status={s} /> {statusLabel[lang][s]}</span>
                <b>{num(counts[s], lang)}</b>
              </button>
            ))}
          </div>
          {counts.none > 0 && (
            <p className="category-note">
              {lang === 'en' ? 'No reports means we have no record of a restriction here. Check before you apply or pay.' : 'রিপোর্ট নেই মানে আমাদের কাছে কোনো বিধিনিষেধের তথ্য নেই। আবেদন বা টাকা দেওয়ার আগে যাচাই করুন।'}
            </p>
          )}
          <p className="lab category-total" role="status">{num(matches.length, lang)} {matches.length === 1 && lang === 'en' ? 'result' : w.results}</p>
          {matches.map(item => {
            const name = lang === 'bn' && item.nameBn ? item.nameBn : item.name
            const context = [
              item.city !== item.name ? item.city : undefined,
              item.countryName?.[lang] !== name ? item.countryName?.[lang] : undefined,
              !field && item.since ? fmtDate(item.since, lang) : undefined,
              !field && item.sources ? `${num(item.sources, lang)} ${lang === 'en' && item.sources === 1 ? 'source' : t.sourcesN}` : undefined,
            ].filter(Boolean).join(' · ')
            return (
              <Link key={item.href} to="/{-$lang}/$category/$id" params={{ lang: langParam(lang), category: slugOf[category], id: item.id }}
                search={{ field }} className="category-result">
                <Mark domain={item.domain} country={item.country} size={26} title={name} />
                <span><b>{name}</b>{context && <small>{context}</small>}</span>
                <StatusTag status={resultStatus(item, field)} lang={lang} />
              </Link>
            )
          })}
          {!matches.length && <p className="category-note">{w.noMatch} <button type="button" onClick={reset} className="category-reset">{w.reset}</button></p>}
        </div>
      </div>
    </section>
  )
}
