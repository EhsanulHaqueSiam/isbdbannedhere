import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { goalFor, purposes } from '../../../data/tools.ts'
import { CategoryWave, CountryMap, Dots, ListHead, PlaceRow } from '../../../components/Atlas.tsx'
import { statuses } from '../../../data/explorer.ts'
import { getHub } from '../../../data/api.ts'
import type { Hub, HubEntry } from '../../../data/hubs.ts'
import { TODAY } from '../../../data/today.ts'
import { Flag } from '../../../components/ui.tsx'
import { Icon } from '../../../components/Icon.tsx'
import { useSend, useToast } from '../../../components/ShareKit.tsx'
import { categoryLabel, dict, fmtDate, headline, type Lang } from '../../../lib/i18n.ts'
import { num, purposeLabel, shareText } from '../../../lib/captions.ts'
import type { Channel } from '../../../lib/share.ts'
import { langOf, langParam, useLang } from '../../../lib/lang.ts'
import { SITE, breadcrumbs, ogImage, seo } from '../../../lib/site.ts'

// Country hub, /in/uae (and /bn/in/uae; the short link /uae redirects here, scripts/seo.ts). One verdict for the
// country, a row per entry linking to it, and a share row that sends the short link with a Bangla-first caption.

const words = {
  en: {
    visa: 'Visas',
    tourism: 'Tourist visa',
    country: 'Work and student visas',
    limited: (n: string, of: string) => `${n} of ${of} limited`,
    send: (name: string) => `Send ${name} to WhatsApp`,
    shortLink: 'Short link to say out loud',
    others: 'Other countries',
    facebook: 'Facebook',
    seeAll: 'See all',
    title: (name: string) => `Is BD banned in ${name}? Visa, work and study bans for Bangladeshis`,
    tail: `Every entry links its sources. As of ${fmtDate(TODAY)}.`,
  },
  bn: {
    visa: 'ভিসা',
    tourism: 'ট্যুরিস্ট ভিসা',
    country: 'কাজ ও স্টুডেন্ট ভিসা',
    limited: (n: string, of: string) => `${of}টির মধ্যে ${n}টিতে বাধা`,
    send: (name: string) => `${name}: হোয়াটসঅ্যাপে পাঠান`,
    shortLink: 'মুখে বলার মতো ছোট লিংক',
    others: 'অন্যান্য দেশ',
    facebook: 'ফেসবুক',
    seeAll: 'সব দেখুন',
    title: (name: string) => `${name}: বাংলাদেশিদের জন্য ভিসা, কাজ ও পড়াশোনার নিষেধাজ্ঞা`,
    tail: `প্রতিটি তথ্যের সাথে সূত্র আছে। তারিখ ${fmtDate(TODAY, 'bn')}।`,
  },
} satisfies Record<Lang, unknown>

/** Visa entries are named after the country, so the hub names them by what they cover instead. */
const entryName = (e: HubEntry, lang: Lang) => (e.category === 'tourism' || e.category === 'country' ? words[lang][e.category] : (lang === 'bn' && e.nameBn) || e.name)

export const Route = createFileRoute('/{-$lang}/in/$country')({
  loader: async ({ params }) => {
    const d = await getHub({ data: params.country })
    if (!d) throw notFound()
    return d
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return {}
    const { hub } = loaderData
    const lang = langOf(params)
    const say = hub.text[lang]
    const names = hub.groups.flatMap((g) => g.entries).slice(0, 4).map((e) => entryName(e, lang)).join(', ')
    return seo({
      path: hub.path,
      lang,
      title: words[lang].title(hub.name[lang]),
      ogTitle: `${say.question} ${headline[lang][hub.status]}`,
      description: `${headline[lang][hub.status]} ${say.sentence} ${names}${lang === 'bn' ? '।' : '.'} ${words[lang].tail}`,
      image: ogImage('in', hub.slug),
      jsonLd: [breadcrumbs([[hub.name.en, hub.path]])],
    })
  },
  component: HubPage,
})

function HubPage() {
  const { hub, map, tracks, others, verdicts } = Route.useLoaderData()
  const lang = useLang()
  const t = dict[lang]
  const w = words[lang]
  const name = hub.name[lang]
  const short = `${lang === 'bn' ? '/bn' : ''}/${hub.slug}`
  const dated = Object.values(tracks).filter((track) => track.dating === 'months')
  const most = Math.max(1, ...others.map((o) => o.places))
  return (
    <div className="atlas hub">
      <div className={map ? 'fig' : 'fig solo'}>
        <div>
          <h1 className={name.length > 12 ? 'an hub-title long' : 'an hub-title'}><Flag code={hub.code} className="fl hero-flag" title={name} /> {name}</h1>
          <p className="hub-line">{hub.text[lang].sentence}</p>
          {verdicts && <div className="hub-purposes">
            {purposes.map(p => {
              const { total, counts } = verdicts[p]
              if (!total) return null
              return (
                <Link key={p} to="/{-$lang}" params={{ lang: langParam(lang) }} search={{ country: hub.code, goal: goalFor(p) }}>
                  <span><b className="an">{purposeLabel[lang][p]}</b><span>{w.limited(num(counts.shut + counts.restricted, lang), num(total, lang))} →</span></span>
                  <Dots list={statuses.flatMap(s => Array.from({ length: counts[s] }, () => s))} lang={lang} />
                </Link>
              )
            })}
          </div>}
          <p className="quietly">{num(hub.sources, lang)} {t.sourcesN} · {t.asOf} {fmtDate(TODAY, lang)}</p>
        </div>
        {map && <CountryMap map={map} title={`${name}: ${num(map.dots.length, lang)}`} lang={lang} />}
      </div>

      {dated.length >= 8 && <CategoryWave tracks={Object.values(tracks)} lang={lang} />}

      {hub.groups.map((g) => (
        <section key={g.group} className="sect">
          <h2 className="an">{g.group === 'visa' ? w.visa : categoryLabel[lang][g.group]}</h2>
          {[...new Set(g.entries.map(e => e.category))].map(category => {
            const list = g.entries.filter(e => e.category === category)
            const rowOf = (e: HubEntry) => {
              const track = tracks[e.href]
              return track && <PlaceRow key={e.href} i={e} track={track} status={e.status} name={entryName(e, lang)} context={e.city !== e.name ? e.city : undefined} lang={lang} />
            }
            return (
              <div key={category} className="hub-list">
                <ListHead category={category} lang={lang} />
                {list.slice(0, 12).map(rowOf)}
                {list.length > 12 && <details><summary>{w.seeAll} · {num(list.length, lang)}</summary>{list.slice(12).map(rowOf)}</details>}
              </div>
            )
          })}
        </section>
      ))}

      <div className="pair">
        <section className="sect" id="share">
          <h2 className="an">{t.shareTitle}</h2>
          <HubShare hub={hub} lang={lang} path={short} />
          <p className="quietly" style={{ marginTop: 10 }}>{w.shortLink}: <b>{(SITE || '').replace(/^https?:\/\//, '')}{short}</b></p>
        </section>
        {others.length > 0 && (
          <section className="sect">
            <h2 className="an">{w.others}</h2>
            <div className="ranks">
              {others.slice(0, 8).map(rank)}
              {others.length > 8 && <details><summary>{w.seeAll} · {num(others.length, lang)}</summary>{others.slice(8).map(rank)}</details>}
            </div>
          </section>
        )}
      </div>
    </div>
  )

  function rank(o: (typeof others)[number]) {
    return (
      <Link key={o.code} to="/{-$lang}/in/$country" params={{ lang: langParam(lang), country: o.slug }}>
        <span><Flag code={o.code} /> {o.name[lang]}</span><i style={{ width: `${(o.places / most) * 100}%` }} /><b>{num(o.places, lang)}</b>
      </Link>
    )
  }
}

/**
 * The big WhatsApp button, the other channels, and on phones a sticky bar with the four that matter most.
 * Every channel gets the same caption: the Bangla line, the English line, then the tracked short link.
 */
function HubShare({ hub, lang, path }: { hub: Hub; lang: Lang; path: string }) {
  const { toast, say } = useToast()
  const s = shareText[lang]
  const text = `${hub.text.bn.line}\n${hub.text.en.line}`
  // Read at tap time only, so the prerendered HTML doesn't depend on where it is served.
  const url = `${SITE || (typeof location === 'undefined' ? '' : location.origin)}${path}`
  const send = useSend({ lang, text, url, card: `hub-${hub.slug}`, format: 'link', say })
  const label = (ch: Channel) => (ch === 'facebook' ? words[lang].facebook : s.channels[ch])
  const button = (ch: Channel, big?: string) => (
    <button key={ch} type="button" className={`hb-ch ch-${ch}${big ? ' big' : ''}`} onClick={() => void send(ch)}>
      <Icon name={ch} size={big ? 22 : 18} />
      <span>{big ?? label(ch)}</span>
    </button>
  )
  // The phone's own share sheet where there is one, else the link goes on the clipboard.
  const more = () => (navigator.share ? navigator.share({ text, url }).catch(() => {}) : send('copy'))
  return (
    <>
      <div className="hb-chans">
        {button('whatsapp', words[lang].send(hub.name[lang]))}
        {(['messenger', 'facebook', 'x', 'telegram', 'copy'] as const).map((ch) => button(ch))}
      </div>
      <div className="hb-bar" role="group" aria-label={s.shareThis}>
        {(['whatsapp', 'facebook', 'messenger'] as const).map((ch) => button(ch))}
        <button type="button" className="hb-ch ch-more" onClick={() => void more()}><Icon name="share" /><span>{s.more}</span></button>
      </div>
      {toast}
    </>
  )
}
