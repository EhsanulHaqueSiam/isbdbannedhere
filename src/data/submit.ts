import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader, setResponseHeader } from '@tanstack/react-start/server'
import { normalizeUrl } from '../lib/url.ts'
import type { Place } from './places-index.ts'

export type { Place }

// Reader receipts. A pasted link is stored in D1 (migrations/) as pending and never changes a page on its own: the
// daily review checks the source and turns real ones into events in data/*.json. Three gates keep unrelated links out:
// the form warns on video, social and shortened links (lib/url.ts looksUnlikely); submit reads the page and refuses
// one that never mentions Bangladesh (below); the review rejects the rest with a reason.
// Server-only modules (places-index, page, snap, cloudflare:workers) are dynamically imported inside handlers so
// client bundles never pull in server data and Worker cold starts avoid running full entity derivations.

export type SubmitResult =
  | { ok: true; duplicate: boolean; id: number; url: string; entity: Place | null; title: string | null; publisher: string | null; published: string | null }
  | { ok: false; error: 'invalid' | 'busy' | 'unavailable' }
  | { ok: false; error: 'unrelated'; url: string; title: string | null; publisher: string }

const PER_DAY = 10

async function sha256(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const submitReceipt = createServerFn({ method: 'POST' })
  .validator((d: { url: string; entity?: string; note?: string }) => ({
    url: String(d.url ?? '').slice(0, 2000),
    entity: d.entity ? String(d.entity).slice(0, 120) : undefined,
    note: d.note ? String(d.note).trim().slice(0, 500) : undefined,
  }))
  .handler(async ({ data }): Promise<SubmitResult> => {
    const url = normalizeUrl(data.url)
    if (!url) return { ok: false, error: 'invalid' }
    const [{ lookupPlace }, { env, waitUntil }] = await Promise.all([import('./places-index.ts'), import('cloudflare:workers')])
    if (!env.DB) return { ok: false, error: 'unavailable' }
    // "category/id" of an entry that exists, else none: readers can't invent entries.
    const entity = lookupPlace(data.entity)?.key ?? null
    // Salted hash, never the raw IP: enough to rate-limit, useless to identify anyone.
    const who = await sha256(`${env.IP_SALT ?? ''}|${getRequestHeader('cf-connecting-ip') ?? 'local'}`)
    if (env.SUBMIT_LIMIT && !(await env.SUBMIT_LIMIT.limit({ key: who })).success) return { ok: false, error: 'busy' }

    // Combine daily rate-limit check and duplicate URL lookup into a single D1 round-trip.
    const [todayRes, dupRes] = await env.DB.batch([
      env.DB.prepare("SELECT count(*) AS n FROM receipts WHERE ip_hash = ?1 AND created_at > datetime('now', '-1 day')").bind(who),
      env.DB.prepare('SELECT id, entity, title, publisher, published FROM receipts WHERE url = ?1').bind(url),
    ])
    const today = (todayRes?.results[0] as { n: number } | undefined)?.n ?? 0
    if (today >= PER_DAY) return { ok: false, error: 'busy' }

    const dup = dupRes?.results[0] as { id: number; entity: string | null; title: string | null; publisher: string | null; published: string | null } | undefined
    if (dup) return { ok: true, duplicate: true, id: dup.id, url, entity: lookupPlace(dup.entity ?? entity), title: dup.title, publisher: dup.publisher, published: dup.published }

    // Read the page now (streamed up to 400 KB): a link that never mentions Bangladesh is answered, not queued.
    const { extractExcerpt, mentionsBangladesh, readPage, startReview } = await import('./page.ts')
    const page = await readPage(url)
    if (page && !mentionsBangladesh(page)) return { ok: false, error: 'unrelated', url, title: page.title, publisher: page.publisher }

    const added = await env.DB.prepare("INSERT OR IGNORE INTO receipts (url, entity, note, origin, ip_hash, title, publisher, published) VALUES (?1, ?2, ?3, 'reader', ?4, ?5, ?6, ?7)")
      .bind(url, entity, data.note ?? null, who, page?.title ?? null, page?.publisher ?? null, page?.published ?? null)
      .run()
    if (!added.meta.changes) return { ok: true, duplicate: true, id: 0, url, entity: lookupPlace(entity), title: page?.title ?? null, publisher: page?.publisher ?? null, published: page?.published ?? null }
    // Purge cached public queue HTML at the edge so newly submitted receipts show up immediately.
    waitUntil(purgeReceiptsCache())
    if (page && env.SUBQ_API_KEY) waitUntil(precheck(env, url, extractExcerpt(page)).catch((e) => console.warn('[receipts] precheck failed', url, e)))
    waitUntil(startReview(env.REVIEW_HOOK, added.meta.last_row_id))
    return { ok: true, duplicate: false, id: added.meta.last_row_id, url, entity: lookupPlace(entity), title: page?.title ?? null, publisher: page?.publisher ?? null, published: page?.published ?? null }
  })

async function purgeReceiptsCache() {
  const edge = (globalThis as { caches?: { default?: Cache } }).caches?.default
  if (!edge) return
  const origin = 'https://isbdbannedhere.site'
  await Promise.all(['/receipts', '/bn/receipts'].map((p) => edge.delete(new Request(`${origin}${p}`)).catch(() => false)))
}

type Env = (typeof import('cloudflare:workers'))['env']

/** SubQ Snap notes what the article reports for Bangladeshis, so the review starts with a hint. It never sets the verdict. */
async function precheck(env: Env, url: string, excerpt: string) {
  const { snapVerdicts } = await import('./snap.ts')
  const [verdict] = await snapVerdicts(env.SUBQ_API_KEY!, [excerpt])
  await env.DB!.prepare('UPDATE receipts SET claimed_status = ?1 WHERE url = ?2').bind(verdict ?? null, url).run()
}

export type ReceiptStatus = { id: number; url: string; entity: Place | null; origin: string; verdict: 'pending' | 'verified' | 'rejected'; title: string | null; publisher: string | null; published: string | null; claimed: string | null; reason: string | null; received: string }

const cols = 'id, url, entity, origin, verdict, title, publisher, published, claimed_status AS claimed, reason, created_at AS received'
type Row = Omit<ReceiptStatus, 'entity'> & { entity: string | null }

/** Public status of one receipt for its tracking page. Never returns the reader's note or IP hash. */
export const getReceipt = createServerFn({ method: 'GET' })
  .validator((id: number) => Math.max(0, Math.floor(Number(id) || 0)))
  .handler(async ({ data: id }): Promise<ReceiptStatus | null> => {
    setResponseHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60')
    const [{ lookupPlace }, { env }] = await Promise.all([import('./places-index.ts'), import('cloudflare:workers')])
    if (!env.DB || !id) return null
    const r = await env.DB.prepare(`SELECT ${cols} FROM receipts WHERE id = ?1`).bind(id).first<Row>().catch(() => null)
    return r ? { ...r, entity: lookupPlace(r.entity) } : null
  })

/** The public queue (/receipts): newest first, with counts per verdict. Single batched D1 round-trip. */
export const listReceipts = createServerFn({ method: 'GET' })
  .validator((v: string) => (v === 'verified' || v === 'rejected' ? v : 'pending'))
  .handler(async ({ data: verdict }): Promise<{ verdict: string; counts: Record<string, number>; list: ReceiptStatus[] }> => {
    setResponseHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60')
    const empty = { verdict, counts: { pending: 0, verified: 0, rejected: 0 }, list: [] }
    const [{ lookupPlace }, { env }] = await Promise.all([import('./places-index.ts'), import('cloudflare:workers')])
    if (!env.DB) return empty
    // Single D1 batch round-trip; uses receipts_verdict_id covering index (migrations/0003_indexes.sql).
    const both = await env.DB
      .batch([
        env.DB.prepare('SELECT verdict, count(*) AS n FROM receipts GROUP BY verdict'),
        env.DB.prepare(`SELECT ${cols} FROM receipts WHERE verdict = ?1 ORDER BY id DESC LIMIT 60`).bind(verdict),
      ])
      .catch((e: unknown) => (console.warn('[receipts] list failed', e), null))
    if (!both) return empty
    const countsRows = (both[0]?.results ?? []) as { verdict: string; n: number }[]
    const rows = (both[1]?.results ?? []) as Row[]
    return {
      verdict,
      counts: { ...empty.counts, ...Object.fromEntries(countsRows.map((r) => [r.verdict, r.n])) },
      list: rows.map((r) => ({ ...r, entity: lookupPlace(r.entity) })),
    }
  })
