import handler from '@tanstack/react-start/server-entry'

// Worker entry. Static assets and prerendered pages are served directly by Cloudflare Static Assets
// (wrangler.jsonc run_worker_first: false), so this Worker only runs for dynamic routes (/receipts, /receipt/*,
// /_serverFn/*, /card/*) and the daily cron. Dynamic GET receipt pages are edge-cached for 30s via caches.default
// so viral traffic hits Cloudflare PoP cache (~1ms, 0 D1 reads) instead of D1; new submissions purge the cache.
const CANON = 'isbdbannedhere.site'
const CACHEABLE_GET = /^(\/bn)?\/receipts?(\/[^/]+)?$/

type Env = { ASSETS?: { fetch(request: Request): Promise<Response> } }
type Ctx = { waitUntil(p: Promise<unknown>): void }

export default {
  async fetch(request: Request, env: Env, ctx?: Ctx) {
    const url = new URL(request.url)
    // Not on localhost: the prerender fetches every page over plain http from a local worker.
    const host = request.headers.get('host') ?? ''
    const local = url.hostname === 'localhost' || url.hostname.startsWith('127.') || /^(localhost|127\.)/.test(host)
    if ((url.protocol === 'http:' && !local) || (url.hostname !== CANON && (url.hostname.endsWith('.workers.dev') || url.hostname === `www.${CANON}`))) {
      url.protocol = 'https:'
      url.hostname = CANON
      return Response.redirect(url.toString(), 301)
    }

    const edge = !local && request.method === 'GET' && CACHEABLE_GET.test(url.pathname)
      ? (globalThis as { caches?: { default?: Cache } }).caches?.default
      : undefined
    if (edge) {
      const cacheKey = new Request(url.toString(), { method: 'GET' })
      const hit = await edge.match(cacheKey)
      if (hit) return hit
      const res = await handler.fetch(request, env as never)
      if (res.status === 200) {
        const cached = new Response(res.body, res)
        cached.headers.set('Cache-Control', 'public, max-age=15, s-maxage=30, stale-while-revalidate=60')
        const put = edge.put(cacheKey, cached.clone())
        if (ctx) ctx.waitUntil(put)
        else await put
        return cached
      }
      return res
    }

    return handler.fetch(request, env as never)
  },
  scheduled(_controller: unknown, _env: unknown, ctx: Ctx) {
    ctx.waitUntil(import('./data/watcher.ts').then(({ watchNews }) => watchNews()))
  },
}
