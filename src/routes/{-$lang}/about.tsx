import { createFileRoute, Link } from '@tanstack/react-router'
import { getAbout } from '../../data/api.ts'
import { entryParams, nameIn } from '../../components/Atlas.tsx'
import { Favicon } from '../../components/Post.tsx'
import { Glyph } from '../../components/ui.tsx'
import { ReceiptForm } from '../../components/ReceiptForm.tsx'
import type { Status } from '../../data/derive.ts'
import { statuses } from '../../data/explorer.ts'
import { num } from '../../lib/captions.ts'
import { dict, fmtDate, statusLabel, type Lang } from '../../lib/i18n.ts'
import { langOf, useLang } from '../../lib/lang.ts'
import { seo } from '../../lib/site.ts'

export const Route = createFileRoute('/{-$lang}/about')({
  loader: () => getAbout(),
  head: ({ params }) => seo({ path: '/about', lang: langOf(params), title: 'How this works: sources, statuses and corrections | Is BD banned here?', description: 'How every status is decided from dated sources, what Shut out, Restricted, Unclear and Disputed mean, and the public corrections list.' }),
  component: About,
})

const words = {
  en: {
    statuses: 'What each mark means', sources: (n: string) => `${n} sources behind it`, who: 'Who reported it', rules: 'Rules', reply: 'Right of reply', credits: 'Credits', none: 'None yet.', places: 'places',
    tier: { official: 'Official pages', press: 'Press reports', community: 'Community reports' },
    meaning: {
      shut: 'Stopped or never offered to Bangladeshis, with a source.',
      restricted: 'Open, with conditions only Bangladeshis face: caps, deposits, extra checks, some intakes only.',
      unclear: 'A ban whose announced end date passed with no update, or with no new source or check in 180 days.',
      disputed: 'A report says one thing, the institution or a government says another. Both are shown.',
      reopened: 'A source says it is open to Bangladeshis again.',
      none: 'Nobody has sent a receipt. Not a guarantee.',
    },
    list: [
      'No source, no status change. Every entry links to what it’s based on.',
      'Status is computed from the history of events, never typed by hand.',
      'An end date passing makes a ban Unclear, not Reopened.',
      'Official sources beat press reports, which beat community reports.',
      'Every share card carries its “as of” date and its source.',
      'We only record restrictions on Bangladeshis specifically, not normal visa or entry requirements.',
      'A report that names only a year is never drawn as if it happened in January.',
    ],
    queue: 'Every link waits in a review queue: someone opens it, checks it names Bangladesh, and only then adds it as a dated event with the source. A link on its own never changes a status.',
    replyText: 'Universities, companies, embassies and governments can respond on the record. Replies are published on the entry with the date, and change the status when they come with a source.',
    credit: 'Flags: country-flag-icons (MIT). Country outlines: Natural Earth (public domain). Fonts: Anton, Permanent Marker, Noto Sans Bengali (SIL OFL). Place photos: Wikimedia Commons, credited on each image. Data: CC BY 4.0.',
    visa: 'Visa access list',
  },
  bn: {
    statuses: 'কোন চিহ্নের কী মানে', sources: (n: string) => `এর পেছনে ${n}টি সূত্র`, who: 'কারা জানিয়েছে', rules: 'নিয়ম', reply: 'জবাব দেওয়ার অধিকার', credits: 'কৃতজ্ঞতা', none: 'এখনও নেই।', places: 'জায়গা',
    tier: { official: 'অফিশিয়াল পেজ', press: 'সংবাদ', community: 'কমিউনিটি রিপোর্ট' },
    meaning: {
      shut: 'বাংলাদেশিদের জন্য বন্ধ করেছে বা কখনোই চালু করেনি, সূত্রসহ।',
      restricted: 'খোলা, তবে শুধু বাংলাদেশিদের জন্য বাড়তি শর্ত: সীমা, জামানত, বাড়তি যাচাই, বা শুধু কিছু ইনটেক।',
      unclear: 'ঘোষিত শেষ তারিখ পেরিয়েছে কিন্তু কোনো খবর নেই, অথবা ১৮০ দিনে নতুন সূত্র বা যাচাই নেই।',
      disputed: 'রিপোর্ট এক কথা বলছে, প্রতিষ্ঠান বা সরকার আরেক কথা। দুটোই দেখানো হয়।',
      reopened: 'সূত্র বলছে বাংলাদেশিদের জন্য আবার খুলেছে।',
      none: 'কেউ এখনও প্রমাণ পাঠায়নি। এটি নিশ্চয়তা নয়।',
    },
    list: [
      'সূত্র না থাকলে অবস্থা বদলায় না। প্রতিটি তথ্যের সঙ্গে সূত্রের লিংক আছে।',
      'অবস্থা ঠিক হয় ঘটনার ইতিহাস থেকে, হাতে লেখা হয় না।',
      'শেষ তারিখ পেরোলে নিষেধাজ্ঞা “অস্পষ্ট” হয়, “আবার খোলা” নয়।',
      'অফিশিয়াল সূত্র সংবাদের চেয়ে, আর সংবাদ কমিউনিটি রিপোর্টের চেয়ে বেশি গুরুত্ব পায়।',
      'প্রতিটি শেয়ার কার্ডে তারিখ ও সূত্র থাকে।',
      'শুধু বাংলাদেশিদের ওপর দেওয়া বিধিনিষেধ রাখা হয়, সাধারণ ভিসার নিয়ম নয়।',
      'রিপোর্টে শুধু সাল থাকলে তা জানুয়ারির ঘটনা হিসেবে আঁকা হয় না।',
    ],
    queue: 'প্রতিটি লিংক যাচাইয়ের তালিকায় থাকে: কেউ খুলে দেখে, বাংলাদেশের কথা আছে কি না মিলিয়ে নেয়, তারপর তারিখ ও সূত্রসহ যোগ করে। শুধু লিংক দিয়ে অবস্থা বদলায় না।',
    replyText: 'বিশ্ববিদ্যালয়, কোম্পানি, দূতাবাস ও সরকার প্রকাশ্যে জবাব দিতে পারে। জবাব তারিখসহ পেজে প্রকাশ হয়, আর সূত্র থাকলে অবস্থা বদলায়।',
    credit: 'পতাকা: country-flag-icons (MIT)। দেশের মানচিত্র: Natural Earth (পাবলিক ডোমেইন)। ফন্ট: Anton, Permanent Marker, Noto Sans Bengali (SIL OFL)। ছবি: Wikimedia Commons, প্রতিটি ছবিতে নাম দেওয়া। তথ্য: CC BY 4.0।',
    visa: 'ভিসা তালিকা',
  },
} satisfies Record<Lang, { meaning: Record<Status, string> } & Record<string, unknown>>

function About() {
  const d = Route.useLoaderData()
  const lang = useLang()
  const t = dict[lang]
  const w = words[lang]
  const most = Math.max(1, ...d.publishers.map((p) => p.count))
  return (
    <div className="atlas">
      <h1 className="an page-title">{t.about}</h1>

      <section>
        <div className="meanings">
          {statuses.map((s) => (
            <div key={s}>
              <Glyph status={s} size={40} />
              <h2 className="an" style={{ fontSize: 25, margin: '14px 0 6px', lineHeight: 1.25 }}>{statusLabel[lang][s]} <span className="c2">{num(d.statuses[s], lang)}</span></h2>
              <p>{w.meaning[s]}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="sect">
        <h2 className="an">{w.sources(num(d.totals.sources, lang))}</h2>
        <div className="srcbar" role="img" aria-label={d.tiers.map((x) => `${w.tier[x.tier]} ${num(x.count, lang)}`).join(', ')}>
          {d.tiers.map((x) => <i key={x.tier} className={x.tier} style={{ flexGrow: x.count }} />)}
        </div>
        <ul className="legend tline">{d.tiers.map((x) => <li key={x.tier}><i className={`src-dot ${x.tier}`} /><b>{num(x.count, lang)}</b> {w.tier[x.tier]}</li>)}</ul>
      </section>

      <div className="pair">
        <section className="sect">
          <h2 className="an">{w.who}</h2>
          <div className="ranks">
            {d.publishers.map((p) => <div key={p.name}><span><Favicon url={p.url} publisher={p.name} /> {p.name}</span><i style={{ width: `${(p.count / most) * 100}%` }} /><b>{num(p.count, lang)}</b></div>)}
          </div>
        </section>
        <section className="sect">
          <h2 className="an">{w.rules}</h2>
          <ol className="rules">{w.list.map((rule) => <li key={rule}>{rule}</li>)}</ol>
        </section>
      </div>

      <div className="pair">
        <section className="sect" id="corrections">
          <h2 className="an">{t.corrections}</h2>
          {d.corrections.length === 0 && <p className="quietly">{w.none}</p>}
          {d.corrections.map((c) => (
            <div key={c.date + c.summary} className="correction">
              <p>{c.items.map((i, k) => <span key={i.href}>{k > 0 && ', '}<Link className="under" to="/{-$lang}/$category/$id" params={entryParams(i.href, lang)}>{nameIn(i, lang)}</Link></span>)} <time>{fmtDate(c.date, lang)}</time></p>
              <p className="quietly">{lang === 'bn' && c.summaryBn ? c.summaryBn : c.summary}</p>
            </div>
          ))}
        </section>
        <div>
          <section className="sect" id="receipts">
            <ReceiptForm lang={lang} />
            <p className="quietly" style={{ marginTop: 12 }}>{w.queue}</p>
          </section>
          <section className="sect" id="reply">
            <h2 className="an">{w.reply}</h2>
            <p className="quietly">{w.replyText}</p>
          </section>
          <section className="sect">
            <h2 className="an">{w.credits}</h2>
            <p className="quietly">{w.credit}{d.visaFree && <> {w.visa}: <a className="under" href={d.visaFree.url}>{d.visaFree.title}</a>, Wikipedia, {d.visaFree.license}, {fmtDate(d.visaFree.retrieved, lang)}.</>}</p>
          </section>
        </div>
      </div>
    </div>
  )
}
