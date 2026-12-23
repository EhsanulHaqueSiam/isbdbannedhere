import { decode } from '../lib/decode.ts'

// Reads a submitted link for the receipt gates (submit.ts). Server only.

export type Page = { title: string | null; publisher: string; published: string | null; text: string }

const MAX_BYTES = 400_000

/** Stream up to `limit` bytes from a Response body and cancel the rest so large pages never exhaust Worker memory. */
async function readBoundedText(res: Response, limit = MAX_BYTES): Promise<string> {
  if (!res.body) return (await res.text()).slice(0, limit)
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let out = ''
  let bytes = 0
  try {
    while (bytes < limit) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      out += decoder.decode(value, { stream: true })
    }
    out += decoder.decode()
  } finally {
    await reader.cancel().catch(() => {})
  }
  return out.slice(0, limit)
}

/** Reads the article: title, publisher, date and its text. Null when the page can't be read (then it is queued as is). */
export async function readPage(url: string, ms = 6000): Promise<Page | null> {
  const html = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; isbdbannedhere receipts)' }, redirect: 'follow', signal: AbortSignal.timeout(ms) })
    .then((res) => (res.ok && res.headers.get('content-type')?.includes('html') ? readBoundedText(res) : ''))
    .catch(() => '')
  if (!html) return null
  const meta = (p: string) => html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]*content=["']([^"']+)`, 'i'))?.[1]
  const raw = meta('og:title') ?? html.match(/<title[^>]*>([^<]+)/i)?.[1]?.trim()
  return {
    title: raw ? decode(raw) : null,
    publisher: decode(meta('og:site_name') ?? new URL(url).hostname.replace(/^www\./, '')),
    published: meta('article:published_time')?.slice(0, 10) ?? null,
    text: html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 40_000),
  }
}

/** Gate 2: a page that never says Bangladesh (either script) can't be a receipt about Bangladeshis. */
export const mentionsBangladesh = (p: Page) => /bangladesh|বাংলাদেশ/i.test(`${p.title ?? ''} ${p.text}`)

/** Focused ~3 KB excerpt around the Bangladesh mention + lead paragraph, cutting SubQ Snap input tokens by ~90%. */
export function extractExcerpt(p: Page, maxChars = 3000): string {
  const head = p.title ? `${p.title}\n\n` : ''
  const budget = Math.max(400, maxChars - head.length)
  if (p.text.length <= budget) return `${head}${p.text}`
  const m = p.text.match(/bangladesh|বাংলাদেশ/i)
  if (!m || m.index === undefined || m.index < budget - 400) return `${head}${p.text.slice(0, budget)}`
  const lead = p.text.slice(0, 700)
  const win = budget - lead.length - 5
  const start = Math.max(700, m.index - Math.floor(win / 3))
  return `${head}${lead}\n...\n${p.text.slice(start, start + win)}`
}

/**
 * Starts the review of a queued receipt right away: a POST to the T3 webhook (secret REVIEW_HOOK) launches the run
 * that reads the article, edits the data, merges and deploys. Without the secret, the daily sweep picks it up.
 */
export async function startReview(hook: string | undefined, id: number) {
  if (!hook) return
  await fetch(hook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }), signal: AbortSignal.timeout(8000) }).catch((e) => console.warn('[receipts] review hook failed', id, e))
}
