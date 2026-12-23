import assert from 'node:assert/strict'
import { test } from 'node:test'
import { entityState, monthStrip, months, confidence, isLimited } from './derive.ts'
import { fields, filters, scopedItems, timeline, distribution } from './explorer.ts'
import { items, TODAY, totals, countriesNow } from './index.ts'
import { exploreItem, explorePayload, resolveStaticPayload, verdictsPayload } from './payloads.ts'
import { goalFor, purposes } from './tools.ts'
import { rowsByCategory, categories } from './rows.ts'
import type { Entity } from './types.ts'

test('every field has a reader goal, including fields with no current reports', () => {
  for (const category of categories) {
    const group = fields.filter(f => f.category === category)
    assert.deepEqual(group.map(f => f.row), rowsByCategory[category])
    for (const f of group) {
      const scoped = scopedItems(explorePayload(), { goal: f.goal, focus: f.key })
      const expected = items.filter(i => i.category === category)
      assert.equal(scoped.length, expected.length)
      for (const i of expected) {
        const hit = scoped.find(v => v.href === i.href)
        assert.equal(hit?.status, i.state.rows[f.row]?.status)
        assert.equal(hit?.field, f.row)
      }
    }
  }
})

test('initial counts, full list, map and current month use only shut and restricted', () => {
  const list = scopedItems(explorePayload(), {})
  const limited = items.filter(i => isLimited(i.state.status))
  assert.equal(resolveStaticPayload('explore.json'), explorePayload())
  assert.equal(list.length, items.length)
  assert.equal(totals.places, limited.length)
  assert.equal(countriesNow.length, new Set(limited.flatMap(i => i.country ? [i.country] : [])).size)
  // Places reported only as "2026" have no month, so the chart leaves them out and says how many.
  const now = timeline(list, months(TODAY)).at(-1)
  assert.equal((now?.shut ?? 0) + (now?.restricted ?? 0) + list.filter(i => i.dating === 'year' && isLimited(i.status)).length, limited.length)
})

test('a new service updates payouts independently of hiring and standing unavailability is not a new ban', () => {
  const entity: Entity = {
    id: 'new', category: 'company', name: 'New service', aliases: [], checked: TODAY,
    events: [{ action: 'unavailable', date: TODAY, rows: ['getpaid'], summary: 'No payouts', sources: [{ url: 'https://example.org', publisher: 'Service', tier: 'official' }] }],
  }
  const extra = exploreItem({ ...entity, href: '/companies/new', state: entityState(entity,TODAY), strip: monthStrip(entity,TODAY), conf: confidence(entity) })
  const payouts = { goal: 'remote', focus: 'company-getpaid' } as const
  const before = scopedItems(explorePayload(), payouts)
  const after = scopedItems([...explorePayload(), extra], payouts)
  assert.equal(distribution(after).shut, distribution(before).shut + 1)
  const hiring = scopedItems([extra], { goal:'remote', focus:'company-jobs' })
  assert.equal(hiring[0]?.status, 'none')
  assert.equal(timeline(scopedItems([extra], payouts), months(TODAY)).at(-1)?.bans, 0)
  assert.equal(filters({ goal:'study', focus:'company-jobs' }).focus, undefined)
})

test('the checker, country comparisons and explorer agree on every destination and purpose', () => {
  for (const purpose of purposes) {
    const scoped = scopedItems(explorePayload(), { goal: goalFor(purpose) })
    for (const country of verdictsPayload()) {
      const list = scoped.filter(i => i.country === country.code)
      assert.deepEqual(country.verdicts[purpose].counts, distribution(list), country.code + ' ' + purpose)
    }
  }
})
