import { createIsomorphicFn } from '@tanstack/react-start'
import type { CountryVerdicts, PlacedStory, WeekPayload } from './payloads.ts'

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

/** This week's changes (/week) and the latest stories for group admins (/share). */
export const getWeek = createIsomorphicFn()
  .server(async (): Promise<WeekPayload> => (await import('./payloads.ts')).weekPayload())
  .client((): Promise<WeekPayload> => fetchStatic<WeekPayload>('week.json'))
