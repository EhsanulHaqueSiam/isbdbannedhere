import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cityAt, cityMap, countryMap } from './atlas.ts'
import { months } from './derive.ts'
import { hubs } from './hubs.ts'
import { inCategory, items } from './index.ts'
import { dating, decode, encode, position, spread, SPAN, trackOf, wave } from './track.ts'
import type { Entity, Event } from './types.ts'

const TODAY = '2026-12-23'
const event = (date: string, action: Event['action'] = 'paused'): Event => ({ date, action, rows: [], summary: '', sources: [] })
const place = (...events: Event[]): Entity => ({ id: 'x', category: 'university', name: 'X', aliases: [], checked: TODAY, events })

test('every city in the data can be put on a map', () => {
  const missing = [...new Set(items.filter((i) => i.city && !cityAt(i)).map((i) => `'${i.city}, ${i.country}'`))]
  assert.deepEqual(missing, [], `add these to src/data/coords.ts as [longitude, latitude]: ${missing.join(' ')}`)
})

test('every country page has an outline', () => {
  const missing = hubs.filter((h) => !countryMap(h.code, [])).map((h) => h.code)
  assert.deepEqual(missing, [], 'run `pnpm shapes`')
})

test('map marks never overlap and stay on the drawing', () => {
  const uk = countryMap('GB', inCategory('university'))
  assert.ok(uk)
  for (const map of [uk, cityMap(inCategory('city'))]) {
    map.dots.forEach((a, i) => {
      assert.ok(a.x > 0 && a.x < map.w && a.y > 0 && a.y < map.h, `${a.name} is off the map`)
      for (const b of map.dots.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > map.r * 1.5, `${a.name} covers ${b.name}`)
    })
  }
})

test('a report that names only a recent year is not given a month', () => {
  const start = months(TODAY, SPAN)[0]!
  assert.equal(dating([event('2026')], start), 'year')
  assert.equal(dating([event('2026'), event('2026-09')], start), 'months')
  assert.equal(dating([event('2018')], start), 'months', 'a year before the chart starts covers the whole chart')
  assert.equal(dating([event('2026-10-13', 'unavailable')], start), 'standing')
  assert.equal(dating([], start), 'none')
})

test('the wave counts undated places apart from the months', () => {
  const { series, peak, undated } = wave([place(event('2026-09')), place(event('2026-09', 'restricted')), place(event('2026'))].map((e) => trackOf(e, TODAY)), TODAY)
  assert.equal(undated, 1)
  assert.deepEqual(series.at(-1), { month: '2026-12', shut: 1, restricted: 1, added: 0 })
  assert.deepEqual([peak.month, peak.added], ['2026-09', 2])
})

test('history survives the one-letter encoding', () => {
  const strip = ['none', 'shut', 'restricted', 'unclear', 'disputed', 'reopened'] as const
  assert.deepEqual(decode(encode([...strip])), [...strip])
})

test('timeline marks keep their order and their distance', () => {
  const dates = months(TODAY, 13)
  const at = ['2026-11-30', '2026-12-01', '2026-12-02'].map((d) => position(d, dates))
  const out = spread(at, 5)
  assert.ok(out[1]! - out[0]! >= 5 && out[2]! - out[1]! >= 5 && out[2]! <= 100)
})
