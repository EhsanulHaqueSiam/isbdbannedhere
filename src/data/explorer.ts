import { severity, type Status } from './derive.ts'
import type { ExploreItem } from './payloads.ts'
import { categories, type Category, type Row, rowsByCategory } from './rows.ts'

export const pageSize = 12
export const goals = ['study', 'travel', 'remote', 'work'] as const
export type Goal = typeof goals[number]
export const views = ['overview', 'map', 'history'] as const
export const statuses = ['shut', 'restricted', 'unclear', 'disputed', 'reopened', 'none'] as const satisfies readonly Status[]

// A field belongs to one reader goal. Identically named fields can have different meanings across categories.
const assignments = {
  university: { bachelors: 'study', masters: 'study', phd: 'study', research: 'study' },
  country: { student: 'study', work: 'work', settle: 'work' },
  company: { signup: 'remote', pay: 'remote', getpaid: 'remote', jobs: 'remote' },
  city: { visit: 'travel', medical: 'travel', study: 'study', work: 'work' },
  tourism: { entry: 'travel', transit: 'travel', book: 'travel' },
  publication: { publish: 'study', getpaid: 'remote', attend: 'study', fund: 'study' },
} satisfies { [C in Category]: Record<typeof rowsByCategory[C][number], Goal> }

export type Field = { category: Category; row: Row; key: string; goal: Goal }
export const fields: Field[] = categories.flatMap(category => {
  const group: Partial<Record<Row, Goal>> = assignments[category]
  return rowsByCategory[category].flatMap(row => {
    const goal = group[row]
    return goal ? [{ category, row, goal, key: category + '-' + row }] : []
  })
})

export type Filters = {
  goal?: Goal
  focus?: string
  country?: string
  cat?: Category
  status?: Status
  view?: typeof views[number]
  page?: number
  month?: string
}

export function filters(s: Record<string, unknown>): Filters {
  const goal = goals.find(g => g === s.goal)
  const focus = fields.find(f => f.key === s.focus && f.goal === goal)
  const view = views.find(v => v === s.view)
  return {
    goal, focus: focus?.key, view,
    cat: goal ? undefined : categories.find(c => c === s.cat),
    country: typeof s.country === 'string' && /^[A-Z]{2}$/.test(s.country) ? s.country : undefined,
    status: statuses.find(v => v === s.status),
    page: typeof s.page === 'number' && Number.isSafeInteger(s.page) && s.page > 1 ? s.page : undefined,
    month: view === 'history' && typeof s.month === 'string' && /^\d{4}-\d{2}$/.test(s.month) ? s.month : undefined,
  }
}

export function scopedItems(index: ExploreItem[], options: Filters) {
  const { goal, focus, cat, country } = options
  const scope = fields.filter(f => f.goal === goal && (!focus || f.key === focus))
  return index.flatMap(i => {
    if ((cat && cat !== i.category) || (country && i.country !== country)) return []
    const rows = scope.filter(f => f.category === i.category).map(f => f.row)
    if (goal && !rows.length) return []
    const strip = !goal ? i.strip : i.strip.map((_, month) =>
      rows.reduce<Status>((worst, row) => {
        const s = i.history[row]?.[month] ?? 'none'
        return severity[s] > severity[worst] ? s : worst
      }, 'none'),
    )
    const status = strip.at(-1) ?? 'none'
    const field = rows.find(r => (i.history[r]?.at(-1) ?? 'none') === status)
    const changes = !goal ? i.changes : i.changes.filter(e => !e.rows.length || rows.some(r => e.rows.includes(r)))
    return [{ ...i, field, status, strip, changes }]
  }).sort((a,b) => severity[b.status] - severity[a.status] || a.name.localeCompare(b.name))
}
export type ScopedItem = ReturnType<typeof scopedItems>[number]

export function distribution(list: { status: Status }[]) {
  const counts: Record<Status, number> = { shut: 0, restricted: 0, unclear: 0, disputed: 0, reopened: 0, none: 0 }
  for (const i of list) counts[i.status]++
  return counts
}

export function timeline(list: ScopedItem[], dates: string[]) {
  return dates.map((month, j) => {
    const events = list.flatMap(item => item.changes.filter(e => e.date.slice(0, 7) === month).map(event => ({ item, event })))
    return {
      month,
      // A report that names only a year has no month to stand in.
      shut: list.filter(i => i.dating !== 'year' && i.strip[j] === 'shut').length,
      restricted: list.filter(i => i.dating !== 'year' && i.strip[j] === 'restricted').length,
      bans: events.filter(({ event }) => ['paused', 'extended', 'restricted'].includes(event.action)).length,
      reopened: events.filter(({ event }) => event.action === 'reopened').length,
      events: events.sort((a,b) => b.event.date.localeCompare(a.event.date)),
    }
  })
}
