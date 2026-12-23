import { Link } from '@tanstack/react-router'
import type { Lang } from '../lib/i18n.ts'
import type { Filters } from '../data/explorer.ts'
import { langParam } from '../lib/lang.ts'
import world from '../lib/world.json'

// Isolated from Viz.tsx so non-home pages (category, entry, hub) never download world.json.
const dotsAt: Partial<Record<string, [number, number]>> = { HK: [114.2, 22.3], BH: [50.55, 26.07], MV: [73.22, 3.2], SG: [103.82, 1.35], MT: [14.4, 35.9], QA: [51.18, 25.35], MU: [57.55, -20.35] }
const paths: Record<string, string> = world.paths
const at = ([lon, lat]: [number, number]) => ({ cx: (((lon + 180) / 360) * 1000).toFixed(1), cy: (((83 - lat) / 140) * 440).toFixed(1) })

/**
 * The world, equirectangular. Countries in `banned` are drawn in the sign colour and filter the current results; Bangladesh
 * is white. `names` label the links for screen readers. Static markup, so it costs no JS after hydration.
 */
export function WorldMap({ banned, names, lang, filters, viewBox = '60 20 880 330', title }: { banned: string[]; names: Record<string, string>; lang: Lang; filters: Filters; viewBox?: string; title: string }) {
  const on = new Set(banned)
  const L = langParam(lang)
  return (
    <svg className="map" viewBox={viewBox} role="group" aria-label={title}>
      {Object.entries(paths).map(([code, d]) =>
        code === 'BD' ? <path key={code} d={d} className="bd" /> : on.has(code) ? (
          <Link key={code} to="/{-$lang}" params={{ lang: L }} search={{ ...filters, country: code, status: undefined, page: undefined }} hash="every" aria-label={names[code]}>
            <path d={d} className="on"><title>{names[code]}</title></path>
          </Link>
        ) : <path key={code} d={d} className="off" />,
      )}
      {banned.filter((c) => !paths[c] && dotsAt[c]).map((c) => (
        <Link key={c} to="/{-$lang}" params={{ lang: L }} search={{ ...filters, country: c, status: undefined, page: undefined }} hash="every" aria-label={names[c]}>
          <circle {...at(dotsAt[c]!)} r="6" className="on" stroke="#fff" strokeWidth="1.5"><title>{names[c]}</title></circle>
        </Link>
      ))}
    </svg>
  )
}
