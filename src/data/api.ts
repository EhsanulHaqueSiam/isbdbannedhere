import { createIsomorphicFn } from '@tanstack/react-start'
import type { AboutPayload, ExploreItem, CategoryPayload, HomePayload, HubPayload, ItemPayload, Lite, SearchEntry } from './payloads.ts'

export type { Lite, SearchEntry }

// All static read data is emitted at build time as immutable JSON under /d/<hash>/ and served directly by
// Cloudflare Static Assets (zero Worker invocations, zero CPU, CDN edge-cached). During SSR/prerender the server
// branch reads directly from memory; in the browser the client branch fetches & caches the static JSON.

const hash = typeof __DATA_HASH__ === 'string' ? __DATA_HASH__ : 'dev'
const mem = new Map<string, Promise<unknown>>()

function fetchStatic<T>(path: string): Promise<T> {
  const url = `/d/${hash}/${path}`
  let p = mem.get(url)
  if (!p) {
    p = fetch(url).then((r) => (r.status === 404 ? null : r.ok ? r.json() : Promise.reject(new Error(`${r.status} ${url}`))))
    mem.set(url, p)
    void p.then(value => { if (value === null) mem.delete(url) }, () => mem.delete(url))
  }
  return p as Promise<T>
}

export const getHome = createIsomorphicFn()
  .server(async (): Promise<HomePayload> => (await import('./payloads.ts')).homePayload())
  .client((): Promise<HomePayload> => fetchStatic<HomePayload>('home.json'))

export const getCategory = createIsomorphicFn()
  .server(async (opts: { data: string }): Promise<CategoryPayload | null> => (await import('./payloads.ts')).categoryPayload(opts.data))
  .client((opts: { data: string }): Promise<CategoryPayload | null> => fetchStatic<CategoryPayload | null>(`cat/${encodeURIComponent(opts.data)}.json`))

export const getItem = createIsomorphicFn()
  .server(async (opts: { data: { slug: string; id: string } }): Promise<ItemPayload | null> => (await import('./payloads.ts')).itemPayload(opts.data.slug, opts.data.id))
  .client((opts: { data: { slug: string; id: string } }): Promise<ItemPayload | null> => fetchStatic<ItemPayload | null>(`item/${encodeURIComponent(opts.data.slug)}/${encodeURIComponent(opts.data.id)}.json`))

export const getHub = createIsomorphicFn()
  .server(async (opts: { data: string }): Promise<HubPayload | null> => (await import('./payloads.ts')).hubPayload(opts.data))
  .client((opts: { data: string }): Promise<HubPayload | null> => fetchStatic<HubPayload | null>(`hub/${encodeURIComponent(opts.data)}.json`))

/** Compact index for client-side search & My list, fetched once from Static Assets and kept in memory. */
export const getSearchIndex = createIsomorphicFn()
  .server(async (): Promise<SearchEntry[]> => (await import('./payloads.ts')).searchIndexPayload())
  .client((): Promise<SearchEntry[]> => fetchStatic<SearchEntry[]>('search.json'))

export const getAbout = createIsomorphicFn()
  .server(async (): Promise<AboutPayload> => (await import('./payloads.ts')).aboutPayload())
  .client((): Promise<AboutPayload> => fetchStatic<AboutPayload>('about.json'))

export const getExplorer = createIsomorphicFn()
  .server(async (): Promise<ExploreItem[]> => (await import('./payloads.ts')).explorePayload())
  .client((): Promise<ExploreItem[]> => fetchStatic<ExploreItem[]>('explore.json'))
