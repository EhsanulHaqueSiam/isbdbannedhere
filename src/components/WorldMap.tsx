import { Link } from '@tanstack/react-router'
import type { Lang } from '../lib/i18n.ts'
import type { Filters } from '../data/explorer.ts'
import { langParam } from '../lib/lang.ts'
import { dotFor, worldPaths } from '../lib/world.ts'

/**
 * The world, equirectangular. Countries in `banned` are drawn in the sign colour and filter the current results; Bangladesh
 * is white. `names` label the links for screen readers. Static markup, so it costs no JS after hydration.
 */
export function WorldMap({ banned, names, lang, filters, viewBox = '60 20 880 330', title }: { banned: string[]; names: Record<string, string>; lang: Lang; filters: Filters; viewBox?: string; title: string }) {
  const on = new Set(banned)
  const L = langParam(lang)
  return (
    <svg className="map" viewBox={viewBox} role="group" aria-label={title}>
      {Object.entries(worldPaths).map(([code, d]) =>
        code === 'BD' ? <path key={code} d={d} className="bd" /> : on.has(code) ? (
          <Link key={code} to="/{-$lang}" params={{ lang: L }} search={{ ...filters, country: code, status: undefined, page: undefined }} hash="every" aria-label={names[code]}>
            <path d={d} className="on"><title>{names[code]}</title></path>
          </Link>
        ) : <path key={code} d={d} className="off" />,
      )}
      {banned.map((c) => {
        const dot = dotFor(c)
        return dot && (
          <Link key={c} to="/{-$lang}" params={{ lang: L }} search={{ ...filters, country: c, status: undefined, page: undefined }} hash="every" aria-label={names[c]}>
            <circle cx={dot.x} cy={dot.y} r="6" className="on" stroke="#fff" strokeWidth="1.5"><title>{names[c]}</title></circle>
          </Link>
        )
      })}
    </svg>
  )
}
