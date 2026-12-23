import { Link, createFileRoute } from '@tanstack/react-router'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { getSearchIndex, type SearchEntry } from '../../data/api.ts'
import { SearchBox } from '../../components/Search.tsx'
import { Dots, State, entryParams, nameIn } from '../../components/Atlas.tsx'
import { Mark } from '../../components/ui.tsx'
import { dict } from '../../lib/i18n.ts'
import { langOf, useLang } from '../../lib/lang.ts'
import { seo } from '../../lib/site.ts'
import { track } from '../../lib/track.ts'

const LazyListCard = lazy(() => import('../../components/Card.tsx').then((m) => ({ default: m.ListCard })))
const LazyPreview = lazy(() => import('../../components/ShareSheet.tsx').then((m) => ({ default: m.Preview })))

export const Route = createFileRoute('/{-$lang}/list')({
  head: ({ params }) => seo({ path: '/list', lang: langOf(params), title: 'Check my list: universities, visas and companies | Is BD banned here?', description: 'Add the universities, countries and companies you plan to apply to or visit and see which ones shut out Bangladeshis. Stays on your phone.' }),
  component: MyList,
})

const KEY = 'isbd:list'
const bad = (i: SearchEntry) => ['shut', 'disputed', 'unclear', 'restricted'].includes(i.status)

/** The shortlist lives in this browser only. Nothing is sent anywhere. */
function MyList() {
  const lang = useLang()
  const t = dict[lang]
  const [keys, setKeys] = useState<string[]>([])
  const [list, setList] = useState<SearchEntry[]>([])
  const [card, setCard] = useState(false)
  const full = useRef<HTMLDivElement>(null)

  // Save only after the stored list has loaded; saving the first empty render would wipe it.
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setKeys(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[])
    setReady(true)
  }, [])
  useEffect(() => {
    if (!ready) return
    localStorage.setItem(KEY, JSON.stringify(keys))
    if (!keys.length) {
      setList([])
      return
    }
    // Uses the cached static search index (0 Worker invocations, 0 extra network after first search).
    void getSearchIndex().then((index) => {
      const byKey = new Map(index.map((i) => [`${i.category}/${i.id}`, i]))
      setList(keys.slice(0, 20).map((k) => byKey.get(k)).filter((i): i is SearchEntry => !!i))
    })
  }, [keys, ready])

  const n = list.filter(bad).length

  async function share() {
    if (!full.current) return
    const { toBlob } = await import('html-to-image')
    const blob = await toBlob(full.current, { width: 1080, height: 1920, pixelRatio: 1 })
    if (!blob) return
    const file = new File([blob], 'my-list.png', { type: 'image/png' })
    track('shortlist_card', { size: list.length, notSafe: n })
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: `I checked my list: ${t.notSafe(n, list.length)}. Check yours: ${location.origin} #isBDbannedhere` }).catch(() => {})
    else Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'my-list.png' }).click()
  }

  return (
    <section className="atlas">
      <h1 className="an page-title">{t.myListTitle}</h1>
      {list.length > 0 && (
        <div style={{ marginBottom: 26 }}>
          <p className="an fig-line" style={{ margin: '0 0 14px' }}>{t.notSafe(n, list.length)}</p>
          <Dots list={list.map((i) => i.status)} size={24} lang={lang} />
        </div>
      )}
      <div>
      <p className="quietly" style={{ marginBottom: 10 }}>{t.myListHint}</p>
      <div>
        <SearchBox lang={lang} onPick={(e) => { const k = `${e.category}/${e.id}`; if (!keys.includes(k)) { setKeys([...keys, k]); track('shortlist_add', { item: k }) } }} />
      </div>
      <div style={{ marginTop: 14 }}>
        {list.map((i) => (
          <div key={i.href} className="listed">
            <Link to="/{-$lang}/$category/$id" params={entryParams(i.href, lang)}><Mark domain={i.domain} country={i.country} size={32} title={nameIn(i, lang)} />{nameIn(i, lang)}</Link>
            <State status={i.status} lang={lang} />
            <button type="button" aria-label={`${t.remove} ${i.name}`} onClick={() => setKeys(keys.filter((k) => k !== `${i.category}/${i.id}`))}>✕</button>
          </div>
        ))}
      </div>
      {list.length > 0 && (
        <button className="btn" onClick={() => setCard(true)}>{t.makeCard}</button>
      )}
      {card && (
        <Suspense fallback={null}>
          <div className="pn" style={{ marginTop: 16, padding: 16, display: 'grid', justifyItems: 'center', gap: 10 }}>
            <LazyPreview format="story" width={220}><LazyListCard list={list} /></LazyPreview>
            <button className="btn" onClick={share}>↗ {t.shareNow}</button>
            <div style={{ position: 'fixed', left: -99999, top: 0 }} aria-hidden="true"><div ref={full}><LazyListCard list={list} /></div></div>
          </div>
        </Suspense>
      )}
      </div>
    </section>
  )
}
