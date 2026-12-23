import { parseCategory, slugOf } from '../../../data/rows-slug.ts'
import { Link, createFileRoute, notFound, useHydrated } from '@tanstack/react-router'
import { Suspense, lazy, useState } from 'react'
import { getItem } from '../../../data/api.ts'
import { rowsByCategory, type Row } from '../../../data/rows.ts'
import { confidence, type Status } from '../../../data/derive.ts'
import type { Item } from '../../../data/index.ts'
import logoList from '../../../data/logos.json'
import { decode } from '../../../data/track.ts'
import { TODAY } from '../../../data/today.ts'
import { EntryShare, QuickShare } from '../../../components/EntryShareBar.tsx'
import { num } from '../../../lib/captions.ts'
import { ReceiptForm } from '../../../components/ReceiptForm.tsx'
import { Dots } from '../../../components/Atlas.tsx'
import { Timeline, numbered } from '../../../components/Timeline.tsx'
import { Glyph } from '../../../components/ui.tsx'
import type { Event, Handles } from '../../../data/types.ts'
import { SourcePost } from '../../../components/Post.tsx'
import { categoryLabel, dict, fmtDate, headline, placeName, prep, rowLabel, scope, sentence, seoTitle, statusLabel, type Lang } from '../../../lib/i18n.ts'
import { langOf, langParam, useLang } from '../../../lib/lang.ts'
import { SITE, breadcrumbs, ogImage, seo } from '../../../lib/site.ts'
import '../../../entry.css'

const ShareSheet = lazy(() => import('../../../components/ShareSheet.tsx').then((m) => ({ default: m.ShareSheet })))
const contact = import.meta.env.VITE_CONTACT_EMAIL
const fields = Object.values(rowsByCategory).flat()
const logos = new Set<string>(logoList)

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
    kinds: { university: 'universities', company: 'companies', city: 'cities', publication: 'grants and platforms', tourism: 'destinations', country: 'countries' },
    all: 'All areas', scope: 'Check an area', time: 'Over time', evidence: 'What was reported', peers: 'Compared with the rest',
    peersLine: (n: string, of: string, what: string, status: string, where?: string) => `${n} of ${of} ${what}${where ? ` in ${where}` : ''}: ${status.toLowerCase()}`,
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
    kinds: { university: 'বিশ্ববিদ্যালয়', company: 'কোম্পানি', city: 'শহর', publication: 'অনুদান ও প্ল্যাটফর্ম', tourism: 'গন্তব্য', country: 'দেশ' },
    all: 'সব ক্ষেত্র', scope: 'ক্ষেত্র বেছে নিন', time: 'সময়ের সঙ্গে', evidence: 'যা জানা গেছে', peers: 'অন্যদের তুলনায়',
    peersLine: (n: string, of: string, what: string, status: string, where?: string) => `${where ? `${where}: ` : ''}${of}টি ${what}, ${n}টি ${status}`,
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

/** The place's photo (or its flag, or its logo) in red duotone, with the verdict on a white slab. */
function Hero({ item, status, area, name, countryName, hub, lang }: { item: Item; status: Status; area?: string; name: string; countryName?: string; hub?: string; lang: Lang }) {
  const image = item.photo?.src ?? (item.country && `/flags/${item.country}.svg`)
  const logo = !item.country && item.domain && logos.has(item.domain) ? `/logos/${item.domain}.png` : undefined
  const params = { lang: langParam(lang), category: slugOf[item.category] }
  const showCountry = countryName && countryName !== name
  return (
    <header className={['ph', status, image ? '' : 'plain'].join(' ')}>
      {image && <img src={image} alt="" fetchPriority="high" />}
      {logo && <img className="ph-logo" src={logo} alt="" />}
      <div className="ph-text">
        <p className="kick">
          <Link to="/{-$lang}/$category" params={params}>{categoryLabel[lang][item.category]}</Link>
          {item.city && item.city !== item.name && ` · ${item.city}`}
          {showCountry && <> · {hub ? <Link to="/{-$lang}/in/$country" params={{ lang: langParam(lang), country: hub }}>{countryName}</Link> : countryName}</>}
          {` · ${dict[lang].asOf} ${fmtDate(TODAY, lang)}`}
        </p>
        <h1 className={name.length > 26 ? 'an long' : 'an'}>{name}</h1>
        <p className="record-answer" aria-live="polite"><span className="an slab" key={status}>{headline[lang][status]}</span>{area && <b>{area}</b>}</p>
      </div>
      {item.photo && <a className="ph-credit" href={item.photo.url}>{item.photo.credit}</a>}
    </header>
  )
}

function Entity() {
  const { item, stillOpen, press, peers, countryName, hub } = Route.useLoaderData()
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
  const reports = numbered(item.events).filter(({ event }) => !field || !event.rows.length || event.rows.includes(field)).reverse()
  const conf = field ? confidence({ ...item, events: reports.map((r) => r.event) }) : item.conf
  const choose = (value?: Row) => void navigate({ search: { field: value }, resetScroll: false, replace: true })
  const firstImage = reports.flatMap(({ event }) => event.sources).find((source) => press[source.url])
  const reply = contact ? `mailto:${contact}?subject=${encodeURIComponent('Right of reply: ' + item.name)}` : `${lang === 'bn' ? '/bn' : ''}/about#reply`
  const peerList = decode(peers.all)
  const same = peerList.filter((s) => s === item.state.status).length

  return (
    <>
      <div className="atlas record">
        <Hero item={item} status={status} area={field && rowLabel[lang][field]} name={name} countryName={countryName?.[lang]} hub={hub} lang={lang} />

        <div className="record-fields" role="group" aria-label={w.scope}>
          <button type="button" className="record-field" aria-pressed={!field} onClick={() => choose()}><Glyph status={item.state.status} size={22} /><b>{w.all}</b><span>{statusLabel[lang][item.state.status]}</span></button>
          {rows.map((r) => {
            const state = item.state.rows[r]
            const standing = item.events.some((event) => event.action === 'unavailable' && event.date === state?.since && (!event.rows.length || event.rows.includes(r)))
            const dates = [state?.since && !standing && (lang === 'bn' ? `${fmtDate(state.since, lang)} ${t.sinceWord}` : `${t.sinceWord} ${fmtDate(state.since, lang)}`), state?.until && (lang === 'bn' ? `${fmtDate(state.until, lang)} ${t.untilWord}` : `${t.untilWord} ${fmtDate(state.until, lang)}`)].filter(Boolean).join(', ')
            return (
              <button type="button" key={r} className="record-field" aria-pressed={r === field} onClick={() => choose(field === r ? undefined : r)}>
                <Glyph status={state?.status ?? 'none'} size={22} />
                <b>{rowLabel[lang][r]}</b>
                <span>{statusLabel[lang][state?.status ?? 'none']}{dates && <small>{dates}</small>}</span>
              </button>
            )
          })}
        </div>

        {reports.length > 0 && (
          <section className="sect">
            <h2 className="an">{w.time}</h2>
            <Timeline key={field ?? 'all'} item={item} field={field} lang={lang} />
          </section>
        )}

        <div className="main-side">
          <div>
            {reports.length > 0 && (
              <section className="sect record-evidence" key={field ?? 'all'}>
                <div className="sect-top">
                  <h2 className="an">{w.evidence}{field && ` · ${rowLabel[lang][field]}`}</h2>
                  <span className="quietly">{w.sources(conf.sources)}</span>
                </div>
                <ol>
                  {reports.map(({ event, n }) => (
                    <li key={n} id={`report-${n}`}>
                      <span className="pin still">{num(n, lang)}</span>
                      <div>
                        <h3><time>{fmtDate(event.date, lang)}</time> {w.action[event.action]}
                          <small>{event.rows.length ? rows.filter((r) => event.rows.includes(r)).map((r) => rowLabel[lang][r]).join(', ') : w.all}{event.until && (lang === 'bn' ? ` · ${fmtDate(event.until, lang)} ${t.untilWord}` : ` · ${t.untilWord} ${fmtDate(event.until, lang)}`)}</small>
                        </h3>
                        <p>{lang === 'bn' && event.summaryBn ? event.summaryBn : event.summary}</p>
                        <details open={n === reports[0]?.n}>
                          <summary className="srcs">{event.sources.slice(0, 4).map((s) => <span key={s.url}><i className={`src-dot ${s.tier}`} />{s.publisher}</span>)}{event.sources.length > 4 && <span>+{num(event.sources.length - 4, lang)}</span>}</summary>
                          <div className="record-posts">
                            {event.sources.map((source) => (
                              <SourcePost key={source.url} source={source} lang={lang} compact={source !== firstImage} image={source === firstImage ? press[source.url] : undefined} />
                            ))}
                          </div>
                        </details>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {peerList.length > 1 && (
              <section className="sect">
                <h2 className="an">{w.peers}</h2>
                <p className="record-peers">{w.peersLine(num(same, lang), num(peerList.length, lang), w.kinds[item.category], statusLabel[lang][item.state.status], peers.country?.[lang])}</p>
                <Dots list={peerList} me={peers.index} lang={lang} size={18} />
                <Link className="more-link under" to="/{-$lang}/$category" params={{ lang: langParam(lang), category: slugOf[item.category] }} search={{ country: peers.country ? item.country : undefined }} hash="list">{t.seeAll} →</Link>
              </section>
            )}
            <section className="sect record-receipt">
              <ReceiptForm lang={lang} entity={`${item.category}/${item.id}`} title={w.newer(name)} />
              <a className="under" href={reply}>{t.reply} →</a>
            </section>
          </div>
          <aside>
            <section className="sect record-advice">
              <h2 className="an">{t.nextSteps}</h2>
              <p>{w.advice[status]}</p>
              {item.checked && <p className="quietly">{t.checked} {fmtDate(item.checked, lang)}{conf.lastSource && ` · ${w.latest} ${fmtDate(conf.lastSource, lang)}`}</p>}
              {(item.domain || item.handles || !!item.officials?.length) && (
                <details open={reports.length === 0}>
                  <summary>{w.contacts}</summary>
                  {item.domain && <a href={`https://${item.domain}`}>{item.domain} ↗</a>}
                  {item.handles && <Accounts name={name} handles={item.handles} />}
                  {item.officials?.map((official) => <Accounts key={official.name} name={official.name} handles={official} />)}
                </details>
              )}
            </section>
            {stillOpen.length > 0 && (
              <section className="sect record-options">
                <h2 className="an">{w.alternatives}</h2>
                {stillOpen.map((o) => (
                  <div key={o.name}>
                    {o.href ? <a className="under" href={`${lang === 'bn' ? '/bn' : ''}${o.href}`}>{o.name}</a> : <b>{o.name}</b>}
                    {o.note && <p>{o.href ? statusLabel[lang].none : o.note}</p>}
                  </div>
                ))}
                <p className="quietly">{w.verify}</p>
              </section>
            )}
            <section className="sect record-share">
              <h2 className="an">{t.shareTitle}</h2>
              <EntryShare item={item} lang={lang} onMore={() => setSharing(true)} />
              {field && <p className="quietly">{w.share}</p>}
            </section>
          </aside>
        </div>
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
