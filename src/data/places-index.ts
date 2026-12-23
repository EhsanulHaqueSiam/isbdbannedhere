import places from 'virtual:places-index'

// Ultra-lightweight (~7 KB) entity lookup for the receipts Worker (submit.ts), generated at build time by vite.config.ts.
// Avoids bundling 430+ KB of full data/*.json or running derive.ts / monthStrip on Worker cold start.
export type Place = { key: string; name: string; href: string }

export function lookupPlace(key: string | null | undefined): Place | null {
  if (!key) return null
  const hit = places[key]
  return hit ? { key, name: hit[0], href: hit[1] } : null
}
