// Writes src/data/shapes.json: one simplified outline per country in the data, with the numbers that place a
// longitude and latitude on it. Run `pnpm shapes` after adding a country. Outlines: Natural Earth 1:10m, public domain.
import { writeFileSync } from 'node:fs'
import { items } from '../src/data/index.ts'

type Point = [number, number]
type Box = [number, number, number, number]
type Geometry = { id?: string } & ({ type: 'Polygon'; arcs: number[][] } | { type: 'MultiPolygon'; arcs: number[][][] })
type Topology = { transform: { scale: Point; translate: Point }; arcs: Point[][]; objects: { countries: { geometries: Geometry[] } } }

const get = async <T>(url: string): Promise<T> => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  return res.json() as Promise<T>
}
const [topo, codes] = await Promise.all([
  get<Topology>('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-10m.json'),
  get<[alpha2: string, alpha3: string, numeric: string][]>('https://cdn.jsdelivr.net/npm/i18n-iso-countries@7.14.0/codes.json'),
])
const numeric = new Map(codes.map(([a2, , n]) => [a2, n]))

const W = 430, H = 560, PAD = 8, TOLERANCE = 1.1, MIN_AREA = 7
// Far-off territory that would shrink the mainland to a speck.
const clip: Record<string, Box> = { GB: [-8.7, 49.8, 2.2, 58.75], US: [-125, 24, -66, 50], NZ: [165, -48, 179.5, -34], FR: [-5.5, 41, 10, 51.5], ES: [-9.6, 35.8, 4.5, 44], PT: [-9.8, 36.8, -6, 42.3], NL: [3, 50.7, 7.3, 53.7], NO: [4, 57.8, 31.5, 71.5] }

const { scale, translate } = topo.transform
const arcs = topo.arcs.map((arc) => {
  let x = 0, y = 0
  return arc.map(([dx, dy]): Point => [(x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1]])
})
const ring = (ids: number[]) => ids.flatMap((id, k) => {
  const arc = id < 0 ? [...arcs[~id]!].reverse() : arcs[id]!
  return k ? arc.slice(1) : arc
})
const area = (r: Point[]) => Math.abs(r.reduce((sum, [x, y], i) => sum + x * r[(i + 1) % r.length]![1] - r[(i + 1) % r.length]![0] * y, 0) / 2)
const bounds = (r: Point[]): Box => r.reduce<Box>(([a, b, c, d], [x, y]) => [Math.min(a, x), Math.min(b, y), Math.max(c, x), Math.max(d, y)], [999, 999, -999, -999])
const union = (a: Box, b: Box): Box => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]

/** Douglas-Peucker. */
function simplify(points: Point[]) {
  const keep = new Set([0, points.length - 1])
  const stack: Point[] = [[0, points.length - 1]]
  for (let span = stack.pop(); span; span = stack.pop()) {
    const [a, b] = span, [ax, ay] = points[a]!, [bx, by] = points[b]!, length = Math.hypot(bx - ax, by - ay)
    let far = 0, at = -1
    for (let i = a + 1; i < b; i++) {
      const [x, y] = points[i]!
      const d = length ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length : Math.hypot(x - ax, y - ay)
      if (d > far) { far = d; at = i }
    }
    if (far > TOLERANCE) { keep.add(at); stack.push([a, at], [at, b]) }
  }
  return points.filter((_, i) => keep.has(i))
}

function shape(code: string) {
  const geometry = topo.objects.countries.geometries.find((g) => g.id === numeric.get(code))
  if (!geometry) return null
  const rings = (geometry.type === 'Polygon' ? [geometry.arcs] : geometry.arcs).map((p) => ring(p[0]!))
  const main = rings.reduce((a, b) => (area(b) > area(a) ? b : a)), box = bounds(main)
  const nearX = (box[2] - box[0]) * 0.35, nearY = (box[3] - box[1]) * 0.35, limit = clip[code]
  const kept = rings.filter((r) => {
    const [a, b, c, d] = bounds(r)
    if (limit) return a >= limit[0] && b >= limit[1] && c <= limit[2] && d <= limit[3]
    return area(r) > area(main) * 0.1 || (a > box[0] - nearX && c < box[2] + nearX && b > box[1] - nearY && d < box[3] + nearY)
  })
  const [west, south, east, north] = kept.map(bounds).reduce(union)
  const squeeze = Math.cos((((south + north) / 2) * Math.PI) / 180)
  const ky = Math.min((W - 2 * PAD) / ((east - west) * squeeze), (H - 2 * PAD) / (north - south)), kx = ky * squeeze
  const projected = kept.map((r) => r.map(([lon, lat]): Point => [PAD + (lon - west) * kx, PAD + (north - lat) * ky]))
  // Archipelagos like the Maldives are all specks: keep the biggest ones instead of nothing.
  const visible = projected.filter((r) => area(r) > MIN_AREA)
  const d = (visible.length ? visible : projected.sort((a, b) => area(b) - area(a)).slice(0, 40)).map(simplify)
    .filter((r) => r.length > 3).map((r) => `M${r.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}z`).join('')
  return { w: Math.round((east - west) * kx + 2 * PAD), h: Math.round((north - south) * ky + 2 * PAD), at: [west, north, kx, ky].map((n) => Number(n.toFixed(4))), d }
}

const out: Record<string, NonNullable<ReturnType<typeof shape>>> = {}
const missing: string[] = []
for (const code of [...new Set(items.flatMap((i) => (i.country ? [i.country] : [])))].sort()) {
  const s = shape(code)
  if (s?.d) out[code] = s
  else missing.push(code)
}
const json = JSON.stringify(out)
writeFileSync('src/data/shapes.json', json)
console.log(`shapes: ${Object.keys(out).length} countries, ${Math.round(json.length / 1024)} KB${missing.length ? `, no outline for ${missing.join(', ')}` : ''}`)
