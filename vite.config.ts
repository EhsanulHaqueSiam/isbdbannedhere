import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { cloudflare } from '@cloudflare/vite-plugin'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'

import { slugOf } from './src/data/rows-slug.ts'
import type { Category } from './src/data/rows.ts'

const BUILD_DATE = new Date().toISOString().slice(0, 10)

// Content hash of all static data + build date, used to fingerprint /d/<hash>/*.json for immutable CDN caching.
function computeDataHash(): string {
  const h = createHash('sha256').update(BUILD_DATE)
  for (const f of readdirSync('src/data').filter((n) => /\.(ts|json)$/.test(n) && !n.endsWith('.test.ts')).sort()) h.update(f).update(readFileSync(join('src/data', f)))
  for (const f of readdirSync('data').filter((n) => n.endsWith('.json')).sort()) {
    h.update(f).update(readFileSync(join('data', f)))
  }
  return h.digest('hex').slice(0, 10)
}
const DATA_HASH = computeDataHash()

function collectUsedCountryCodes(): string[] {
  const codes = new Set<string>(['BD'])
  for (const f of readdirSync('data').filter((n) => n.endsWith('.json'))) {
    const j = JSON.parse(readFileSync(join('data', f), 'utf8'))
    const arr = Array.isArray(j) ? j : (j.destinations ?? [])
    for (const x of arr) if (typeof x?.country === 'string' && /^[A-Z]{2}$/.test(x.country)) codes.add(x.country)
  }
  return [...codes].sort()
}

function buildPlacesIndex(): Record<string, [name: string, href: string]> {
  const out: Record<string, [string, string]> = {}
  for (const f of readdirSync('data').filter((n) => n.endsWith('.json') && n !== 'visa-free.json').sort()) {
    const arr = JSON.parse(readFileSync(join('data', f), 'utf8')) as { id: string; category: Category; name: string }[]
    for (const e of arr) {
      const k = `${e.category}/${e.id}`
      if (!out[k]) out[k] = [e.name, `/${slugOf[e.category]}/${e.id}`]
    }
  }
  return out
}

const VIRTUAL_PLACES_ID = 'virtual:places-index'
const RESOLVED_VIRTUAL_PLACES_ID = '\0' + VIRTUAL_PLACES_ID

/**
 * 1. Validates data/*.json with ArkType at build time (keeping ArkType out of client and Worker bundles).
 * 2. Exposes `virtual:places-index` (~7 KB) so the receipts Worker never bundles 430 KB of full data/*.json.
 * 3. Serves /flags/:code.svg and /d/:hash/*.json in vite dev.
 * 4. Emits /flags/*.svg (used country flags) and /d/<hash>/*.json (immutable static data) into dist/client/ on build,
 *    so client navigations, hovers and search hit Cloudflare Static Assets with zero Worker invocations.
 */
function staticDataPlugin(): Plugin {
  let emitted = false
  let validated = false
  return {
    name: 'isbd-static-data',
    resolveId(id) {
      if (id === VIRTUAL_PLACES_ID) return RESOLVED_VIRTUAL_PLACES_ID
    },
    load(id) {
      if (id === RESOLVED_VIRTUAL_PLACES_ID) return `export default ${JSON.stringify(buildPlacesIndex())}`
    },
    async buildStart() {
      if (validated) return
      validated = true
      const { type } = await import('arktype')
      const { Entity, VisaFree } = await import('./src/data/schema.ts')
      const problems: string[] = []
      for (const f of readdirSync('data').filter((n) => n.endsWith('.json'))) {
        const json: unknown = JSON.parse(readFileSync(join('data', f), 'utf8'))
        if (f === 'visa-free.json') {
          const v = VisaFree(json)
          if (v instanceof type.errors) problems.push(`${f}: ${v.summary}`)
          continue
        }
        if (!Array.isArray(json)) { problems.push(`${f}: not an array`); continue }
        for (const raw of json) {
          const e = Entity(raw)
          if (e instanceof type.errors) problems.push(`${f} ${(raw as { id?: string })?.id ?? '?'}: ${e.summary}`)
        }
      }
      if (problems.length) throw new Error(`[data] invalid entries:\n${problems.slice(0, 20).join('\n')}`)
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0] ?? ''
        const flagMatch = url.match(/^\/flags\/([A-Z]{2})\.svg$/)
        if (flagMatch) {
          const p = join('node_modules/country-flag-icons/3x2', `${flagMatch[1]}.svg`)
          if (existsSync(p)) {
            res.setHeader('Content-Type', 'image/svg+xml')
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
            res.end(readFileSync(p))
            return
          }
        }
        const dataMatch = url.match(/^\/d\/[^/]+\/(.+\.json)$/)
        if (dataMatch) {
          try {
            const mod = await import('./src/data/payloads.ts')
            const payload = mod.resolveStaticPayload(decodeURIComponent(dataMatch[1]!))
            if (payload === null) { res.statusCode = 404; res.end('Not found'); return }
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify(payload))
            return
          } catch (e) {
            next(e)
            return
          }
        }
        next()
      })
    },
    async closeBundle() {
      if (emitted || this.environment?.name !== 'client') return
      emitted = true
      const outDir = 'dist/client'
      const flagsDir = join(outDir, 'flags')
      mkdirSync(flagsDir, { recursive: true })
      for (const code of collectUsedCountryCodes()) {
        const src = join('node_modules/country-flag-icons/3x2', `${code}.svg`)
        if (existsSync(src)) copyFileSync(src, join(flagsDir, `${code}.svg`))
      }
      const { allStaticPayloads } = await import('./src/data/payloads.ts')
      const payloads = allStaticPayloads()
      const dataRoot = join(outDir, 'd', DATA_HASH)
      for (const [rel, body] of Object.entries(payloads)) {
        const target = join(dataRoot, rel)
        mkdirSync(target.slice(0, target.lastIndexOf('/')), { recursive: true })
        writeFileSync(target, JSON.stringify(body))
      }
    },
  }
}

export default defineConfig(({ mode }) => ({
  // "As of" date and data content hash baked into every page and card, so server and client agree.
  define: {
    __BUILD_DATE__: JSON.stringify(BUILD_DATE),
    __DATA_HASH__: JSON.stringify(DATA_HASH),
  },
  plugins: [
    // Runs the server on Cloudflare Workers (workerd in dev, a Worker in production). Must come first.
    // remoteBindings off: builds never open a remote Workers AI session (it kept the process alive). Production uses real bindings.
    cloudflare({ viteEnvironment: { name: 'ssr' }, remoteBindings: false }),
    staticDataPlugin(),
    // Every page is prerendered to plain HTML so links unfurl fast and pages load on 3G.
    // The sitemap lists every crawled page; it needs the public origin from .env.production. Filtered views and anchor links
    // (/about#reply) reach the sitemap list before the filter runs, so the filter also marks them excluded.
    tanstackStart({
      // /receipts reads D1 on every request, so it is never prerendered.
      prerender: { enabled: true, crawlLinks: true, filter: (page) => (!/[?#]/.test(page.path) && !/^(\/bn)?\/receipts?(\/|$)/.test(page.path)) || ((page.sitemap = { exclude: true }), false) },
      sitemap: { host: loadEnv(mode, process.cwd(), 'VITE_').VITE_SITE_URL },
    }),
    viteReact(),
  ],
}))
