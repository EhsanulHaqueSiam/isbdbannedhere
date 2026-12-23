import { Suspense, lazy, useRef, useState } from 'react'
import type { Item } from '../data/index.ts'
import { TODAY } from '../data/today.ts'
import type { Lang } from '../lib/i18n.ts'
import { tracked, type Channel } from '../lib/share.ts'
import { caption, groupCaption, shareText } from '../lib/captions.ts'
import { ORIGIN, topSource } from '../lib/card-meta.ts'
import { Channels, Icon, nodeBlob, useSend, useToast } from './ShareKit.tsx'

// Lightweight share bars for entry pages. ShareCard (plus qrcode-generator and card photos) is only lazy-loaded
// when the reader actually requests an image (Instagram / Download / More), never on initial page load or hover.
const LazyShareCard = lazy(() => import('./Card.tsx').then((m) => ({ default: m.ShareCard })))

const entryUrl = (item: Item, lang: Lang) => `${ORIGIN}${lang === 'bn' ? '/bn' : ''}${item.href}`

const entryWords = {
  en: { prompt: 'Know someone applying here? Send it now.', pick: 'Pick a card: story, post, video →' },
  bn: { prompt: 'কেউ এখানে আবেদন করছে? এখনই পাঠান।', pick: 'কার্ড বেছে নিন: স্টোরি, পোস্ট, ভিডিও →' },
} satisfies Record<Lang, unknown>

export function EntryShare({ item, lang, onMore }: { item: Item; lang: Lang; onMore: () => void }) {
  const s = shareText[lang]
  const w = entryWords[lang]
  const { toast, say } = useToast()
  const [armed, setArmed] = useState(false)
  const node = useRef<HTMLDivElement>(null)
  const card = `${item.category}-${item.id}`
  const url = entryUrl(item, lang)
  const text = caption(item, { mode: 'bn', asOf: TODAY })
  const send = useSend({ lang, text, url, card, format: 'link', say })
  const group = groupCaption(item, { asOf: TODAY, url: tracked(url, card, 'facebook'), source: topSource(item)?.publisher })
  const media = async () => {
    setArmed(true)
    // Wait for the lazy ShareCard chunk to mount and its picture to decode, then render it.
    for (let i = 0; i < 60 && !(node.current?.firstElementChild && [...node.current.querySelectorAll('img')].every((im) => im.complete)); i++) {
      await new Promise((r) => setTimeout(r, 100))
    }
    const b = await nodeBlob(node.current, 'story')
    return b && new File([b], `isbdbannedhere-${item.id}-story.${b.type === 'image/png' ? 'png' : 'jpg'}`, { type: b.type || 'image/jpeg' })
  }
  return (
    <div className="qs-top">
      <p className="sen" style={{ margin: '18px 0 8px' }}>{w.prompt}</p>
      <Channels lang={lang} send={send} media={media} group={group} card={card} format="story" nativeText={`${text}\n${tracked(url, card, 'copy')}`} />
      <button type="button" className="btn out" onClick={onMore}>{w.pick}</button>
      {armed && (
        <div style={{ position: 'fixed', left: -99999, top: 0 }} aria-hidden="true">
          <div ref={node}>
            <Suspense fallback={null}>
              <LazyShareCard item={item} format="story" lang={lang} />
            </Suspense>
          </div>
        </div>
      )}
      {toast}
    </div>
  )
}

export function QuickShare({ item, lang, onMore, bar }: { item: Item; lang: Lang; onMore: () => void; bar?: boolean }) {
  const s = shareText[lang]
  const { toast, say } = useToast()
  const send = useSend({ lang, text: caption(item, { mode: 'bn', asOf: TODAY }), url: entryUrl(item, lang), card: `${item.category}-${item.id}`, format: 'link', say })
  return (
    <div className={bar ? 'qs qs-bar pn' : 'qs qs-inline'}>
      {bar && <p className="lab">{s.shareThis}</p>}
      <div className="qs-row">
        {(['whatsapp', 'facebook', 'messenger'] as const satisfies Channel[]).map((ch) => (
          <button key={ch} type="button" className={`chb ch-${ch}`} onClick={() => void send(ch)}><Icon name={ch} /><span>{s.channels[ch === 'facebook' ? 'fb' : ch]}</span></button>
        ))}
        <button type="button" className="chb ch-more" onClick={onMore}><Icon name="share" /><span>{s.more}</span></button>
      </div>
      {toast}
    </div>
  )
}
