import { createIsomorphicFn } from '@tanstack/react-start'
import type { CountryVerdicts, PlacedStory, ShapePayload, WeekPayload } from './payloads.ts'

export type { CountryVerdicts, PlacedStory }

const hash = typeof __DATA_HASH__ === 'string' ? __DATA_HASH__ : 'dev'
const mem = new Map<string, Promise<unknown>>()

function fetchStatic<T>(path: string): Promise<T> {
  const url = `/d/${hash}/${path}`
  let p = mem.get(url)
  if (!p) {
    p = fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status} ${url}`))))
    mem.set(url, p)
    p.catch(() => mem.delete(url))
  }
  return p as Promise<T>
}

/** Every country with an entry, most banned first, with its verdict for study, work and visit. Feeds /check and /compare. */
export const getVerdicts = createIsomorphicFn()
  .server(async (): Promise<CountryVerdicts[]> => (await import('./payloads.ts')).verdictsPayload())
  .client((): Promise<CountryVerdicts[]> => fetchStatic<CountryVerdicts[]>('verdicts.json'))

/** One country's outline and marks, for /check and /compare. */
export const getShape = createIsomorphicFn()
  .server(async (code: string): Promise<ShapePayload | null> => (await import('./payloads.ts')).shapePayload(code))
  .client((code: string): Promise<ShapePayload | null> => fetchStatic<ShapePayload>(`shape/${encodeURIComponent(code)}.json`).catch(() => null))

/** This week's changes (/week) and the latest stories for group admins (/share). */
export const getWeek = createIsomorphicFn()
  .server(async (): Promise<WeekPayload> => (await import('./payloads.ts')).weekPayload())
  .client((): Promise<WeekPayload> => fetchStatic<WeekPayload>('week.json'))
