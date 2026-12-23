import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import type { MapDot, PlaceMap } from '../data/atlas.ts'
import type { Status } from '../data/derive.ts'
import type { Lang } from '../lib/i18n.ts'
import { dotFor, worldPaths } from '../lib/world.ts'
import { MapMarks, Tip, entryParams } from './Atlas.tsx'

// Loaded only by the pages that draw the world, so no other page downloads the outlines.

export type Fill = { tone: Status | 'visa-free' | 'voa' | 'evisa'; title: string; href?: string }

/** On a phone the city map is wider than the screen: open it on the Gulf and South Asia, where most marks are. */
const openOnAsia = (box: HTMLDivElement | null) => { if (box) box.scrollLeft = box.scrollWidth * 0.46 }

/** The world with countries filled by `fills`, or with a mark per city when `map` is given. */
export default function WorldAtlas({ fills = {}, map, statusOf = (d) => d.status, title, tiny, lang }: { fills?: Partial<Record<string, Fill>>; map?: PlaceMap; statusOf?: (dot: MapDot) => Status | 'dim' | null; title: string; tiny?: (n: number) => string; lang: Lang }) {
  const undrawn = Object.keys(fills).filter((code) => fills[code] && !worldPaths[code] && !dotFor(code)).length
  const [tip, setTip] = useState<{ x: number; y: number; text: string }>()
  const hover = (text: string) => ({
    onPointerMove: (e: React.PointerEvent<Element>) => {
      const box = e.currentTarget.closest('svg')?.getBoundingClientRect()
      if (box) setTip({ x: 30 + ((e.clientX - box.left) / box.width) * 970, y: 12 + ((e.clientY - box.top) / box.height) * 400, text })
    },
    onPointerLeave: () => setTip(undefined),
  })
  const country = (code: string, shape: React.ReactNode) => {
    const fill = fills[code]
    if (!fill) return <g key={code}>{shape}</g>
    return fill.href ? <Link key={code} to="/{-$lang}/$category/$id" params={entryParams(fill.href, lang)} tabIndex={-1} {...hover(fill.title)}>{shape}</Link> : <g key={code} {...hover(fill.title)}>{shape}</g>
  }
  const tone = (code: string) => (code === 'BD' ? 'w-bd' : fills[code] ? `w-${fills[code].tone}` : 'w-off')
  return (
    <div className={map ? 'world world-cities' : 'world'} ref={openOnAsia}>
      <svg viewBox="30 12 970 400" role="img" aria-label={title}>
        {Object.entries(worldPaths).map(([code, d]) => country(code, <path className={tone(code)} d={d} />))}
        {Object.keys(fills).map((code) => {
          const dot = dotFor(code)
          return dot && country(code, <circle className={tone(code)} cx={dot.x} cy={dot.y} r="4" />)
        })}
        {map && <MapMarks map={map} statusOf={statusOf} lang={lang} />}
        {tip && <Tip {...tip} w={1000} />}
      </svg>
      {undrawn > 0 && tiny && <p className="quietly">{tiny(undrawn)}</p>}
    </div>
  )
}
