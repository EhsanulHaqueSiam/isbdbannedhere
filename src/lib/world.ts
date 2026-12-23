import world from './world.json'

/** Country outlines on a 1000 x 440 equirectangular world, by ISO code. */
export const worldPaths: Partial<Record<string, string>> = world.paths

const small: Partial<Record<string, [lon: number, lat: number]>> = { HK: [114.2, 22.3], BH: [50.55, 26.07], MV: [73.22, 3.2], SG: [103.82, 1.35], MT: [14.4, 35.9], QA: [51.18, 25.35], MU: [57.55, -20.35] }

/** Where to put a dot for a place too small to have an outline. */
export function dotFor(code: string) {
  const at = small[code]
  return at && !worldPaths[code] ? { x: ((at[0] + 180) / 360) * 1000, y: ((83 - at[1]) / 140) * 440 } : null
}
