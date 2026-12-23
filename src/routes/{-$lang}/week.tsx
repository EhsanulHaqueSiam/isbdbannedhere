import { Link, createFileRoute } from '@tanstack/react-router'
import { useRef } from 'react'
import { getWeek } from '../../data/tools-api.ts'
import { State, Wave, entryParams } from '../../components/Atlas.tsx'
import { ORIGIN, formatSize } from '../../components/Card.tsx'
import { Glyph } from '../../components/ui.tsx'
import { CaptionBox, Channels, Icon, nodeBlob, saveBlob, useCaption, useSend, useToast } from '../../components/ShareKit.tsx'
import { StorySlide, WeekSummary } from '../../components/WeekCards.tsx'
import { dateRange, num, shareText, storyTitle, toolCaption, toolName, weekLines, weekText } from '../../lib/captions.ts'
import { categoryLabel, fmtDate } from '../../lib/i18n.ts'
import { slugOf } from '../../data/rows-slug.ts'
import { langOf, langParam, useLang } from '../../lib/lang.ts'
import { tracked } from '../../lib/share.ts'
import { ogImage, seo } from '../../lib/site.ts'
import { track } from '../../lib/track.ts'

export const Route = createFileRoute('/{-$lang}/week')({
  loader: () => getWeek(),
  head: ({ params, loaderData }) => {
    const lang = langOf(params)
    const range = loaderData ? dateRange(loaderData.from, loaderData.to, lang) : ''
    const lines = loaderData ? weekLines(loaderData.counts, lang).join(', ') : ''
    return seo({
      path: '/week',
      lang,
      title: lang === 'bn' ? `এই সপ্তাহে বাংলাদেশিদের ওপর নিষেধাজ্ঞা (${range}) | Is BD banned here?` : `This week in bans on Bangladeshis (${range}) | Is BD banned here?`,
      description: lang === 'bn' ? `${lines}। গত ৭ দিনের নতুন নিষেধাজ্ঞা আর আবার খোলা, শেয়ার করার মতো ৫টি স্লাইডে।` : `${lines}. The last 7 days of new bans and reopenings, as five slides to share.`,
      image: ogImage('week'),
    })
  },
  component: Week,
})

const words = {
  en: { banned: 'New bans', extended: 'Extended', restricted: 'New restrictions', reopened: 'Reopened', quiet: 'No new changes this week', latest: 'Latest changes', year: 'The last 18 months', slides: 'Slides to share', all: (n: number) => n === 1 ? 'Share this slide' : `Share all ${n} slides`, slide: (n: number) => `Slide ${n}` },
  bn: { banned: 'নতুন নিষেধাজ্ঞা', extended: 'মেয়াদ বেড়েছে', restricted: 'নতুন বিধিনিষেধ', reopened: 'আবার খোলা', quiet: 'এই সপ্তাহে নতুন কিছু নেই', latest: 'সর্বশেষ পরিবর্তন', year: 'গত ১৮ মাস', slides: 'শেয়ার করার স্লাইড', all: (n: number) => `${num(n, 'bn')}টি স্লাইড শেয়ার করুন`, slide: (n: number) => `স্লাইড ${n}` },
}
const W = 280

function Week() {
  const d = Route.useLoaderData()
  const lang = useLang()
  const w = words[lang]
  const s = shareText[lang]
  const nodes = useRef<(HTMLDivElement | null)[]>([])
  const { toast, say } = useToast()
  const url = `${ORIGIN}${lang === 'bn' ? '/bn' : ''}/week`
  const stories = d.stories.slice(0, 4)
  const cap = useCaption((mode) => toolCaption({ bn: weekText(d, 'bn'), en: weekText(d, 'en') }, mode), [])
  const send = useSend({ lang, text: cap.value, url, card: 'week', format: 'post', say })
  const { h } = formatSize.post
  const k = W / formatSize.post.w

  const slide = async (i: number) => {
    const b = await nodeBlob(nodes.current[i] ?? null, 'post')
    return b && new File([b], `isbd-week-${d.to}-${i + 1}.png`, { type: 'image/png' })
  }
  async function shareAll() {
    const files = (await Promise.all([0, ...stories.map((_, i) => i + 1)].map(slide))).filter((f): f is File => !!f)
    const text = `${cap.value}\n${tracked(url, 'week', 'copy')}`
    if (navigator.canShare?.({ files })) {
      await navigator.share({ files, text }).then(() => track('share_done', { channel: 'native', format: 'carousel', card: 'week' }), () => {})
      return
    }
    files.forEach((f) => saveBlob(f, f.name))
    track('share_done', { channel: 'download', format: 'carousel', card: 'week' })
  }
  async function download(i: number) {
    const f = await slide(i)
    if (!f) return
    saveBlob(f, f.name)
    track('share_done', { channel: 'download', format: 'slide', card: 'week' })
  }
  async function copy() {
    await navigator.clipboard.writeText(`${cap.value}\n${tracked(url, 'week', 'copy')}`).catch(() => {})
    say(s.copied)
    track('caption_copy', { card: 'week' })
  }

  const slides = [
    <WeekSummary key="sum" from={d.from} to={d.to} counts={d.counts} stories={d.stories} lang={lang} url={url} />,
    ...stories.map((st) => <StorySlide key={`${st.date}${st.category}${st.status}`} story={st} lang={lang} url={st.items.length === 1 ? `${ORIGIN}${lang === 'bn' ? '/bn' : ''}${st.items[0]!.href}` : url} />),
  ]

  return (
    <section className="atlas">
      <div className="sect-top">
        <h1 className="an page-title">{toolName[lang].week}</h1>
        <span className="lab">{dateRange(d.from, d.to, lang)}</span>
      </div>
      {Object.values(d.counts).every((n) => !n) ? <p className="an fig-line">{w.quiet}</p> : <dl className="tally">
        {(['banned', 'extended', 'restricted', 'reopened'] as const).map((k) => (
          <div key={k}><dt className="an">{num(d.counts[k], lang)}</dt><dd><Glyph status={k === 'restricted' || k === 'reopened' ? k : 'shut'} />{w[k]}</dd></div>
        ))}
      </dl>}
      <h2 className="sect an" style={{ fontSize: 30, marginBottom: 14 }}>{w.latest}</h2>
      {d.latest.map((s) => {
        const one = s.items.length === 1 ? s.items[0] : undefined
        const row = <><span>{storyTitle(s, lang)} <small className="quietly">{categoryLabel[lang][s.category]} · {fmtDate(s.date, lang)}</small></span><State status={s.status} lang={lang} /></>
        const key = `${s.date}${s.category}${s.status}`
        return one
          ? <Link key={key} to="/{-$lang}/$category/$id" params={entryParams(one.href, lang)} className="linkrow">{row}</Link>
          : <Link key={key} to="/{-$lang}/$category" params={{ lang: langParam(lang), category: slugOf[s.category] }} className="linkrow">{row}</Link>
      })}
      <h2 className="sect an" style={{ fontSize: 30, marginBottom: 16 }}>{w.year}</h2>
      <Wave series={d.year} undated={d.undated} lang={lang} />
      <h2 className="sect an" style={{ fontSize: 30 }}>{w.slides}</h2>
      <div className="carousel" aria-label={toolName[lang].week}>
        {slides.map((el, i) => (
          <figure key={i} className="card-in" style={{ width: W, margin: 0 }}>
            <div style={{ width: W, height: h * k, overflow: 'hidden', borderRadius: 8 }}>
              <div style={{ width: formatSize.post.w, height: h, transform: `scale(${k})`, transformOrigin: '0 0' }}>
                <div ref={(n) => { nodes.current[i] = n }}>{el}</div>
              </div>
            </div>
            <figcaption>
              <button type="button" className="btn out" style={{ marginTop: 8 }} onClick={() => void download(i)}><Icon name="download" />{s.download} · {w.slide(i + 1)}</button>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="week-share">
        <button type="button" className="btn big" onClick={() => void shareAll()}><Icon name="share" size={22} />{w.all(slides.length)}</button>
        <div className="pn tool-panel">
          <p className="lab">{s.sendTo}</p>
          <Channels lang={lang} send={send} media={() => slide(0)} card="week" format="post" nativeText={`${cap.value}\n${tracked(url, 'week', 'copy')}`} />
          <CaptionBox lang={lang} mode={cap.mode} setMode={cap.setMode} value={cap.value} onChange={cap.setValue} onCopy={() => void copy()} />
        </div>
      </div>
      {toast}
    </section>
  )
}

