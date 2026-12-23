import { parseCategory, slugOf } from '../../../data/rows-slug.ts'
import { Link, createFileRoute, notFound, useHydrated } from '@tanstack/react-router'
import { Suspense, lazy, useState } from 'react'
import { getItem } from '../../../data/api.ts'
import { rowsByCategory, type Row } from '../../../data/rows.ts'
import { confidence, months, monthStrip, type Status } from '../../../data/derive.ts'
import { TODAY } from '../../../data/today.ts'
import { EntryShare, QuickShare } from '../../../components/EntryShareBar.tsx'
import { num } from '../../../lib/captions.ts'
import { ReceiptForm } from '../../../components/ReceiptForm.tsx'
import { Mark, StatusTag } from '../../../components/ui.tsx'
import type { Event, Handles } from '../../../data/types.ts'
import { SourcePost } from '../../../components/Post.tsx'
import { categoryLabel, dict, fmtDate, headline, placeName, prep, rowLabel, scope, sentence, seoTitle, statusLabel, type Lang } from '../../../lib/i18n.ts'
import { langOf, langParam, useLang } from '../../../lib/lang.ts'
import { SITE, breadcrumbs, ogImage, seo } from '../../../lib/site.ts'
import '../../../entry.css'

const ShareSheet = lazy(() => import('../../../components/ShareSheet.tsx').then((m) => ({ default: m.ShareSheet })))
const contact = import.meta.env.VITE_CONTACT_EMAIL
const fields = Object.values(rowsByCategory).flat()

export const Route = createFileRoute('/{-$lang}/$category/$id')({
  params: { parse: parseCategory },
  validateSearch: (search: Record<string, unknown>): { field?: Row } => ({
    field: fields.find((field) => field === search.field),
  }),
  loader: async ({ params }) => {
    const d = await getItem({ data: { slug: params.category, id: params.id } })
    if (!d) throw notFound()
    return d
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return {}
    const { item } = loaderData
    const lang = langOf(params)
    const slug = slugOf[item.category]
    const title = lang === 'bn' && item.nameBn ? `${item.nameBn}: ${headline.bn[item.state.status]}` : seoTitle(item)
    const sources = [...new Map(item.events.flatMap((e) => e.sources).map((s) => [s.url, s])).values()]
    const desc = `${sentence(item)}${item.state.status === 'none' ? '' : ` ${scope(item).replace(/^./, (x) => x.toUpperCase())}.`} As of ${fmtDate(TODAY)}${sources.length ? `, sources: ${[...new Set(sources.map((s) => s.publisher))].slice(0, 3).join(', ')}` : ''}.`
    const image = ogImage(slug, item.id)
    return seo({
      path: item.href,
      lang,
      title: `${title} | Is BD banned here?`,
      ogTitle: `Is BD banned ${prep(item.category)} ${placeName(item)}? ${headline.en[item.state.status]}`,
      description: desc,
      image,
      type: 'article',
      published: item.events.map((e) => e.date).sort()[0],
      modified: item.checked ?? item.conf.lastSource,
      jsonLd: [
        breadcrumbs([[categoryLabel.en[item.category], `/${slug}`], [item.name, item.href]]),
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: title,
          description: desc,
          image: `${SITE}${image}`,
          datePublished: item.events.map((e) => e.date).sort()[0],
          dateModified: item.checked ?? item.conf.lastSource,
          author: { '@type': 'Organization', name: 'Is BD banned here?', url: `${SITE}/` },
          // Every claim on the page, as citations: what the status is based on.
          citation: sources.map((s) => ({ '@type': 'CreativeWork', name: s.title ?? s.publisher, url: s.url, publisher: s.publisher, datePublished: s.date })),
        },
      ],
    })
  },
  component: Entity,
})

const words = {
  en: {
    all: 'All areas', strictest: 'Strictest status', scope: 'Check an area', evidence: 'Evidence',
    latest: 'Latest source', contacts: 'Official contacts', alternatives: 'Other options to check',
    verify: 'Confirm eligibility and conditions directly.', share: 'Share links and cards cover all areas.',
    sources: (n: number) => n === 1 ? '1 source' : `${n} sources`,
    newer: (n: string) => `Got a newer link about ${n}?`,
    action: { paused: 'Paused', unavailable: 'Unavailable when checked', extended: 'Extended', restricted: 'Restricted', reopened: 'Reopened', denied: 'Report denied' },
    advice: {
      shut: 'Ask for written confirmation before paying a fee or making a booking.',
      restricted: 'Check which conditions apply to you before paying or applying.',
      reopened: 'Check the reopening date and any new conditions before you apply.',
      disputed: 'Sources disagree. Confirm the current rules with the institution or embassy.',
      unclear: 'The last report may be out of date. Ask for the current rules in writing.',
      none: 'No restriction has been reported here. Confirm access directly before you make plans.',
    },
  },
  bn: {
    all: 'সব ক্ষেত্র', strictest: 'সবচেয়ে কঠোর অবস্থা', scope: 'ক্ষেত্র বেছে নিন', evidence: 'প্রমাণ',
    latest: 'সর্বশেষ সূত্র', contacts: 'অফিশিয়াল যোগাযোগ', alternatives: 'যেসব বিকল্প যাচাই করতে পারেন',
    verify: 'যোগ্যতা ও শর্ত সরাসরি যাচাই করুন।', share: 'শেয়ার করলে সব ক্ষেত্রের তথ্য যাবে।',
    sources: (n: number) => `${num(n, 'bn')}টি সূত্র`,
    newer: (n: string) => `${n} নিয়ে নতুন কোনো লিংক?`,
    action: { paused: 'স্থগিত', unavailable: 'যাচাইয়ের সময় চালু ছিল না', extended: 'মেয়াদ বেড়েছে', restricted: 'সীমিত', reopened: 'আবার খুলেছে', denied: 'রিপোর্ট অস্বীকার করেছে' },
    advice: {
      shut: 'ফি দেওয়া বা বুকিংয়ের আগে লিখিতভাবে নিশ্চিত হোন।',
      restricted: 'আবেদন বা টাকা দেওয়ার আগে আপনার ক্ষেত্রে কোন শর্ত প্রযোজ্য তা যাচাই করুন।',
      reopened: 'আবেদনের আগে কবে থেকে চালু হয়েছে এবং নতুন কোনো শর্ত আছে কি না যাচাই করুন।',
      disputed: 'সূত্রগুলো একমত নয়। প্রতিষ্ঠান বা দূতাবাসে বর্তমান নিয়ম জেনে নিন।',
      unclear: 'শেষ রিপোর্টটি পুরোনো হতে পারে। বর্তমান নিয়ম লিখিতভাবে জেনে নিন।',
      none: 'এখানে কোনো বিধিনিষেধের রিপোর্ট নেই। পরিকল্পনার আগে সরাসরি যাচাই করুন।',
    },
  },
} satisfies Record<Lang, { action: Record<Event['action'], string>; advice: Record<Status, string> } & Record<string, unknown>>

function History({ strip, lang }: { strip: Status[]; lang: Lang }) {
  const dates = months(TODAY, strip.length)
  const spans: { status: Status; start: string; end: string }[] = []
  strip.forEach((status, i) => {
    const date = fmtDate(dates[i], lang)
    const last = spans.at(-1)
    if (last?.status === status) last.end = date
    else spans.push({ status, start: date, end: date })
  })
  return (
    <section className="record-history">
      <h2 className="an">{dict[lang].history}</h2>
      <div className="mb" aria-hidden="true">
        {strip.map((status, i) => <i key={dates[i]} className={status} title={`${fmtDate(dates[i], lang)} · ${statusLabel[lang][status]}`} />)}
      </div>
      {spans.map(({ start, end, status }) => (
        <div key={start}>
          <StatusTag status={status} lang={lang} />
          <span className="lab">{start}{start !== end && ` → ${end}`}</span>
        </div>
      ))}
    </section>
  )
}

function Accounts({ name, handles }: { name: string; handles: Handles }) {
  return (
    <div className="record-contacts">
      <b>{name}</b>
      {handles.x && <a href={`https://x.com/${handles.x}`}>X ↗</a>}
      {handles.facebook && <a href={`https://www.facebook.com/${handles.facebook}`}>Facebook ↗</a>}
      {handles.instagram && <a href={`https://www.instagram.com/${handles.instagram}/`}>Instagram ↗</a>}
    </div>
  )
}

function Entity() {
  const { item, stillOpen, press } = Route.useLoaderData()
  const lang = useLang()
  const t = dict[lang]
  const w = words[lang]
  const [sharing, setSharing] = useState(false)
  const rows: readonly Row[] = rowsByCategory[item.category]
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  // Static HTML has no query string. Apply the selected field after hydration.
  const field = useHydrated() ? rows.find((r) => r === search.field) : undefined
  const status = field ? item.state.rows[field]?.status ?? 'none' : item.state.status
  const name = lang === 'bn' && item.nameBn ? item.nameBn : item.name
  const events = item.events
    .filter((event) => !field || !event.rows.length || event.rows.includes(field))
    .sort((a, b) => b.date.localeCompare(a.date))
  const conf = field ? confidence({ ...item, events }) : item.conf
  const strip = field ? monthStrip(item, TODAY, item.strip.length, field) : item.strip
  const choose = (value?: Row) => void navigate({ search: { field: value }, resetScroll: false, replace: true })
  const firstImage = events.flatMap((event) => event.sources).find((source) => press[source.url])
  const reply = contact ? `mailto:${contact}?subject=${encodeURIComponent('Right of reply: ' + item.name)}` : `${lang === 'bn' ? '/bn' : ''}/about#reply`

  return (
    <>
      <div className="record pad">
        <div className="record-main">
          <section className="record-summary">
            <div className="record-heading">
              <Mark domain={item.domain} country={item.country} size={40} title={name} />
              <h1 className="an">{name}</h1>
            </div>
            <p className="lab">
              <Link to="/{-$lang}/$category" params={{ lang: langParam(lang), category: slugOf[item.category] }} search={{ field }}>{categoryLabel[lang][item.category]}</Link>
              {item.city && ` · ${item.city}`}{item.country && ` · ${item.country}`} · {t.asOf} {fmtDate(TODAY, lang)}
            </p>
            <div className="record-answer" aria-live="polite">
              <b>{field ? rowLabel[lang][field] : w.strictest}</b>
              <StatusTag status={status} lang={lang} />
            </div>
            <div role="group" aria-label={w.scope}>
              <div className="record-title">
                <h2 className="an">{w.scope}</h2>
                <button type="button" disabled={!field} onClick={() => choose()}>{w.all}</button>
              </div>
              {rows.map((r) => {
                const state = item.state.rows[r]
                const since = state?.since
                const standing = item.events.some((event) => event.action === 'unavailable' && event.date === since && (!event.rows.length || event.rows.includes(r)))
                return (
                  <button type="button" key={r} className="record-field" aria-pressed={r === field} onClick={() => choose(field === r ? undefined : r)}>
                    <b>{rowLabel[lang][r]}</b>
                    <span className="lab">
                      {since && !standing && `${t.sinceWord} ${fmtDate(since, lang)}`}
                      {state?.until && ` ${t.untilWord} ${fmtDate(state.until, lang)}`}
                    </span>
                    <StatusTag status={state?.status ?? 'none'} lang={lang} />
                  </button>
                )
              })}
            </div>
          </section>
          {events.length > 0 && (
            <div className="record-evidence" key={field ?? 'all'}>
              <History strip={strip} lang={lang} />
              <section>
                <div className="record-title">
                  <h2 className="an">{w.evidence}{field && ` · ${rowLabel[lang][field]}`}</h2>
                  <span className="lab">{w.sources(conf.sources)}</span>
                </div>
                <p className="lab">
                  {t.confidence[conf.best ?? 'none']}
                  {conf.lastSource && ` · ${w.latest} ${fmtDate(conf.lastSource, lang)}`}
                </p>
                <ol>
                  {events.map((event, index) => (
                    <li key={index}>
                      <h3 className="lab">
                        {fmtDate(event.date, lang)} · {w.action[event.action]}
                        {event.until && ` ${t.untilWord} ${fmtDate(event.until, lang)}`} · {event.rows.length ? rows.filter((r) => event.rows.includes(r)).map((r) => rowLabel[lang][r]).join(', ') : w.all}
                      </h3>
                      <p>{lang === 'bn' && event.summaryBn ? event.summaryBn : event.summary}</p>
                      <details open={index === 0}>
                        <summary>{w.sources(event.sources.length)}</summary>
                        {event.sources.map((source) => (
                          <SourcePost key={source.url} source={source} lang={lang} compact={source !== firstImage} image={source === firstImage ? press[source.url] : undefined} />
                        ))}
                      </details>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          )}
        </div>
        <aside className="record-side">
          <section className="record-advice">
            <h2 className="an">{t.nextSteps}</h2>
            <p>{w.advice[status]}</p>
            {item.checked && <p className="lab">{t.checked} {fmtDate(item.checked, lang)}</p>}
            {field && <p className="record-share-note">{w.share}</p>}
            {(item.domain || item.handles || !!item.officials?.length) && (
              <details>
                <summary>{w.contacts}</summary>
                {item.domain && <a href={`https://${item.domain}`}>{item.domain} ↗</a>}
                {item.handles && <Accounts name={name} handles={item.handles} />}
                {item.officials?.map((official) => <Accounts key={official.name} name={official.name} handles={official} />)}
              </details>
            )}
          </section>
          {stillOpen.length > 0 && (
            <section className="record-options">
              <h2 className="an">{w.alternatives}</h2>
              <p>{w.verify}</p>
              {stillOpen.map((o) => (
                <div key={o.name}>
                  {o.href ? <a href={`${lang === 'bn' ? '/bn' : ''}${o.href}`}>{o.name}</a> : <b>{o.name}</b>}
                  {o.note && <p>{o.href ? statusLabel[lang].none : o.note}</p>}
                </div>
              ))}
            </section>
          )}
          <details className="record-share">
            <summary>{lang === 'en' ? 'Share this entry' : 'শেয়ার করুন'}</summary>
            <EntryShare item={item} lang={lang} onMore={() => setSharing(true)} />
          </details>
          <section className="record-receipt">
            <ReceiptForm lang={lang} entity={`${item.category}/${item.id}`} title={w.newer(name)} />
            <a href={reply}>{t.reply} →</a>
          </section>
        </aside>
      </div>
      <div className="qs-space" />
      <QuickShare item={item} lang={lang} onMore={() => setSharing(true)} bar />
      {sharing && (
        <Suspense fallback={null}>
          <ShareSheet item={item} lang={lang} onClose={() => setSharing(false)} />
        </Suspense>
      )}
    </>
  )
}
