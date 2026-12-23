import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { CountryMap, Dots, State, nameIn } from '../../components/Atlas.tsx'
import { useShapes } from '../../components/shapes.ts'
import { statuses } from '../../data/explorer.ts'
import { getShape, getVerdicts, type CountryVerdicts } from '../../data/tools-api.ts'
import { goalFor, purposes, type Purpose } from '../../data/tools.ts'
import { TODAY } from '../../data/today.ts'
import { CardFrame, CardIcon, FRAME_INNER, mono, ORIGIN, sans } from '../../components/Card.tsx'
import { ToolShare } from '../../components/ShareKit.tsx'
import { fitSize, num, purposeLabel, purposeTitle, theName, toolName, verdictWords } from '../../lib/captions.ts'
import { fmtDate, statusLabel, type Lang } from '../../lib/i18n.ts'
import { langOf, langParam, useLang } from '../../lib/lang.ts'
import { ogImage, seo } from '../../lib/site.ts'

type CheckSearch = { c?: string; p?: Purpose }

export const Route = createFileRoute('/{-$lang}/check')({
  validateSearch: (s: Record<string, unknown>): CheckSearch => ({
    ...(typeof s.c === 'string' && /^[A-Z]{2}$/i.test(s.c) ? { c: s.c.toUpperCase() } : {}),
    ...(purposes.includes(s.p as Purpose) ? { p: s.p as Purpose } : {}),
  }),
  loader: async () => {
    const countries = await getVerdicts()
    const shape = countries[0] && await getShape(countries[0].code)
    return { countries, shapes: shape ? [shape] : [] }
  },
  head: ({ params }) => {
    const lang = langOf(params)
    return seo({
      path: '/check',
      lang,
      title: lang === 'bn' ? 'আমি কি আটকে যাব? পড়াশোনা, কাজ বা ভ্রমণের দেশ যাচাই করুন | Is BD banned here?' : 'Am I affected? Check a country for study, work or travel | Is BD banned here?',
      description: lang === 'bn' ? 'দেশ আর উদ্দেশ্য বেছে নিন: কতগুলো বিশ্ববিদ্যালয়, ভিসা আর শহর বাংলাদেশিদের জন্য বন্ধ বা সীমিত, সূত্রসহ।' : 'Pick a country and why you are going: how many universities, visas and cities shut out or restrict Bangladeshis, with sources.',
      image: ogImage('check'),
    })
  },
  component: Check,
})

const words = {
  en: { to: 'Going to', for: 'For', all: (n: string) => `See results for ${n}`, worst: 'Worst first', checkYours: 'Check yours' },
  bn: { to: 'যাচ্ছি', for: 'উদ্দেশ্য', all: (n: string) => `${n}: সব দেখুন`, worst: 'সবচেয়ে খারাপ আগে', checkYours: 'আপনারটাও দেখুন' },
}

const prefix = (lang: Lang) => (lang === 'bn' ? '/bn' : '')

function Check() {
  const { countries, shapes } = Route.useLoaderData()
  const lang = useLang()
  const w = words[lang]
  const [code, setCode] = useState(countries[0]?.code ?? 'GB')
  const [purpose, setPurpose] = useState<Purpose>('study')
  // A shared /check?c=AE&p=visit link opens that answer. Read after mount: the page itself is prerendered.
  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const c = q.get('c')?.toUpperCase()
    const p = q.get('p') as Purpose | null
    if (c && countries.some((x) => x.code === c)) setCode(c)
    if (p && purposes.includes(p)) setPurpose(p)
  }, [countries])
  function choose(c: string, p: Purpose) {
    setCode(c)
    setPurpose(p)
    history.replaceState(history.state, '', `?c=${c}&p=${p}`)
  }
  const c = countries.find((x) => x.code === code) ?? countries[0]
  const map = useShapes(c ? [c.code] : [], shapes)[0]?.map
  if (!c) return null
  const v = c.verdicts[purpose]
  const vw = { bn: verdictWords(v, 'bn'), en: verdictWords(v, 'en') }
  const path = `/check?c=${c.code}&p=${purpose}`
  const text = {
    bn: `${purposeTitle(purpose, c.code, c.name.bn, 'bn')}: ${vw.bn.big} ${vw.bn.sub}\nআপনারটাও দেখুন 👇`,
    en: `${purposeTitle(purpose, c.code, c.name.en, 'en')}: ${vw.en.big} ${vw.en.sub}\nCheck yours 👇`,
  }

  const limited = v.counts.shut + v.counts.restricted
  return (
    <section className="atlas split-check">
      <h1 className="an page-title">{toolName[lang].check}</h1>
      <div className="ask">
        <label><span>{w.to}</span>
          <select value={c.code} onChange={(e) => choose(e.target.value, purpose)}>
            {countries.map((x) => <option key={x.code} value={x.code}>{x.name[lang]}</option>)}
          </select>
        </label>
        <div role="group" aria-label={w.for}>
          {purposes.map((p) => <button key={p} type="button" aria-pressed={p === purpose} onClick={() => choose(c.code, p)}>{purposeLabel[lang][p]}</button>)}
        </div>
      </div>
      <div className={map ? 'fig' : 'fig solo'} aria-live="polite">
        <div>
          {limited > 0 && <p className="an fig-num">{num(limited, lang)}<small>/{num(v.total, lang)}</small></p>}
          <p className="an fig-line">{vw[lang].big}</p>
          <p className="quietly" style={{ marginBottom: 18 }}>{vw[lang].sub}</p>
          <Dots list={statuses.flatMap((s) => Array.from({ length: v.counts[s] }, () => s))} size={18} lang={lang} />
        </div>
        {map && <CountryMap map={map} title={c.name[lang]} statusOf={(dot) => dot[purpose]} lang={lang} />}
      </div>
      <div className="main-side">
        <section className="sect">
          {v.top.length > 0 && <h2 className="an">{w.worst}</h2>}
          {v.top.map((t) => (
            <a key={t.href} href={`${prefix(lang)}${t.href}${t.field ? '?field=' + t.field : ''}`} className="linkrow"><span>{nameIn(t, lang)}</span><State status={t.status} lang={lang} /></a>
          ))}
          <Link className="btn out" to="/{-$lang}" params={{ lang: langParam(lang) }} search={{ country: c.code, goal: goalFor(purpose) }}>{w.all(lang === 'en' ? theName(c.code, c.name.en) : c.name.bn)} →</Link>
          <p className="more-link"><Link className="under" to="/{-$lang}/compare" params={{ lang: langParam(lang) }}>{toolName[lang].compare} →</Link></p>
        </section>
        <section className="sect">
          <ToolShare
            key={`${c.code}-${purpose}`}
            lang={lang}
            id="check"
            file={`isbd-check-${c.code.toLowerCase()}-${purpose}.png`}
            url={`${ORIGIN}${prefix(lang)}${path}`}
            text={text}
            card={<CheckCard c={c} purpose={purpose} lang={lang} url={`${ORIGIN}${prefix(lang)}${path}`} checkYours={w.checkYours} />}
          />
        </section>
      </div>
    </section>
  )
}

/** "Study in the UK / 20 universities shut you out." as a post-size card. */
function CheckCard({ c, purpose, lang, url, checkYours }: { c: CountryVerdicts; purpose: Purpose; lang: Lang; url: string; checkYours: string }) {
  const v = c.verdicts[purpose]
  const vw = verdictWords(v, lang)
  const title = purposeTitle(purpose, c.code, c.name[lang], lang)
  return (
    <CardFrame url={url} lang={lang} green={v.worst === 'reopened'}>
      <p style={{ ...mono(30), display: 'flex', alignItems: 'center', gap: 16 }}>
        <CardIcon status={v.worst} size={48} />
        {title} · {lang === 'bn' ? fmtDate(TODAY, 'bn') : `as of ${fmtDate(TODAY)}`}
      </p>
      <p className="an" style={{ fontSize: fitSize(vw.big, FRAME_INNER, 170, { lines: 3, min: 80 }), lineHeight: lang === 'bn' ? 1.15 : 0.92 }}>{vw.big}</p>
      <p style={sans(fitSize(vw.sub, FRAME_INNER, 54, { lines: 2, face: 'sans', min: 32 }), 1.2)}>{vw.sub}</p>
      {v.top.length > 0 && (
        <div style={{ display: 'grid', gap: 8 }}>
          {v.top.map((t) => {
            const line = `${lang === 'bn' && t.nameBn ? t.nameBn : t.name} · ${statusLabel[lang][t.status]}`
            return <p key={t.href} style={sans(fitSize(line, FRAME_INNER, 40, { face: 'sans', min: 28 }), 1.2)}>{line}</p>
          })}
        </div>
      )}
      <p className="mk" style={{ fontSize: 46, color: '#fff', margin: 0, transform: 'rotate(-2deg)' }}>{checkYours} →</p>
    </CardFrame>
  )
}
