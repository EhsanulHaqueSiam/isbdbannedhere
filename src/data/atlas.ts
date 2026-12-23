import type { Item } from './index.ts'
import type { Status } from './derive.ts'
import { coords } from './coords.ts'
import { purposes, statusFor, type Purpose } from './tools.ts'
import shapesJson from './shapes.json' with { type: 'json' }

// Maps for the pages: a country's outline (or the world) with one mark per place, placed at build time so the browser
// only draws. Server and build only, like payloads.ts.

type Shape = { w: number; h: number; at: number[]; d: string }
const shapes: Partial<Record<string, Shape>> = shapesJson

export type MapDot = { href: string; name: string; nameBn?: string; status: Status; x: number; y: number } & Record<Purpose, Status | null>
export type MapLabel = { text: string; count: number; x: number; y: number; end: boolean; from?: [x: number, y: number] }
export type PlaceMap = { d?: string; w: number; h: number; r: number; dots: MapDot[]; labels: MapLabel[] }

const cityKey = (i: Pick<Item, 'city' | 'country'>) => `${i.city}, ${i.country}`
export const cityAt = (i: Pick<Item, 'city' | 'country'>) => coords[cityKey(i)]

type Anchored = { item: Item; ax: number; ay: number }

/** Marks start on their city and push each other apart until none overlap. */
function swarm(points: Anchored[], r: number) {
  const marks = points.map((p, i) => ({ ...p, x: p.ax + Math.cos(i * 2.4) * 0.5, y: p.ay + Math.sin(i * 2.4) * 0.5 }))
  for (let step = 0; step < 400; step++) {
    for (const m of marks) { m.x += (m.ax - m.x) * 0.04; m.y += (m.ay - m.y) * 0.04 }
    marks.forEach((a, i) => {
      for (const b of marks.slice(i + 1)) {
        const dx = b.x - a.x, dy = b.y - a.y, gap = Math.hypot(dx, dy) || 0.01, push = (2 * r - gap) / 2
        if (push <= 0) continue
        a.x -= (dx / gap) * push; a.y -= (dy / gap) * push
        b.x += (dx / gap) * push; b.y += (dy / gap) * push
      }
    })
  }
  return marks
}
type Mark = ReturnType<typeof swarm>[number]

const FONT = 13, CHAR = 8
/** Names for the busiest and the most isolated cities, each where it covers no mark and no other name. */
function label(marks: Mark[], w: number, h: number, r: number, max: number): MapLabel[] {
  const byCity = new Map<string, Mark[]>()
  for (const m of marks) byCity.set(cityKey(m.item), [...(byCity.get(cityKey(m.item)) ?? []), m])
  const cities = [...byCity.values()].map((group) => {
    const { ax, ay, item } = group[0]!
    const lonely = Math.min(...marks.filter((m) => !group.includes(m)).map((m) => Math.hypot(m.ax - ax, m.ay - ay)), 400)
    return { text: item.city ?? '', count: group.length, ax, ay, rank: group.length > 2 ? 1000 + group.length : lonely }
  }).sort((a, b) => b.rank - a.rank)
  const boxes = marks.map((m) => [m.x - r, m.y - r, m.x + r, m.y + r])
  const labels: MapLabel[] = []
  for (const c of cities) {
    if (labels.length === max) break
    const width = (c.text.length + (c.count > 1 ? 1 + String(c.count).length : 0)) * CHAR
    const spot = [r + 6, 30, 52, 76, 100].flatMap((far) => [0, Math.PI, 0.6, -0.6, Math.PI - 0.6, Math.PI + 0.6].map((turn) => ({ far, x: c.ax + Math.cos(turn) * far, y: c.ay + Math.sin(turn) * far + FONT * 0.35, end: Math.cos(turn) < 0 })))
      .find(({ x, y, end }) => {
        const [a, b, d, e] = [end ? x - width : x, y - FONT, end ? x : x + width, y + 3]
        return a > 0 && d < w && b > 0 && e < h && !boxes.some(([p = 0, q = 0, s = 0, t = 0]) => a < s && d > p && b < t && e > q)
      })
    if (!spot) continue
    boxes.push([spot.end ? spot.x - width : spot.x, spot.y - FONT, spot.end ? spot.x : spot.x + width, spot.y + 3])
    labels.push({ text: c.text, count: c.count, x: round(spot.x), y: round(spot.y), end: spot.end, from: spot.far > 20 ? [round(c.ax), round(c.ay)] : undefined })
  }
  return labels
}
const round = (n: number) => Math.round(n * 10) / 10

function place(list: Item[], at: (lon: number, lat: number) => [number, number], size: Pick<PlaceMap, 'd' | 'w' | 'h' | 'r'>, maxLabels: number): PlaceMap {
  const marks = swarm(list.flatMap((item) => {
    const c = cityAt(item)
    if (!c) return []
    const [ax, ay] = at(...c)
    return [{ item, ax, ay }]
  }), size.r + 0.8)
  return {
    ...size,
    labels: label(marks, size.w, size.h, size.r, maxLabels),
    dots: marks.map(({ item, x, y }) => {
      const [study, work, visit] = purposes.map((p) => statusFor(item, p))
      return { href: item.href, name: item.name, nameBn: item.nameBn, status: item.state.status, x: round(x), y: round(y), study: study ?? null, work: work ?? null, visit: visit ?? null }
    }),
  }
}

/** A country's outline with its cities and universities on it. Null when we have no outline. */
export function countryMap(code: string, list: Item[]): PlaceMap | null {
  const shape = shapes[code]
  if (!shape) return null
  const [west = 0, north = 0, kx = 1, ky = 1] = shape.at
  const pad = 8, gutter = 70
  return place(list.filter((i) => i.country === code), (lon, lat) => [pad + (lon - west) * kx, pad + (north - lat) * ky], { d: shape.d, w: shape.w + gutter, h: shape.h, r: 7.2 }, 7)
}

/** City marks on the 1000 x 440 world of src/lib/world.json; WorldAtlas draws the land. */
export const cityMap = (list: Item[]) => place(list, (lon, lat) => [((lon + 180) / 360) * 1000, ((83 - lat) / 140) * 440], { w: 1000, h: 440, r: 6.4 }, 30)
