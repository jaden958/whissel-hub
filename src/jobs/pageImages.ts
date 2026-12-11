// The images on each deliverable's live page: read the page, keep the images that belong to the piece itself
// (the featured image and the images in the page body), save a copy (src/lib/media.ts) and list them on the deliverable.
// Skipped: the site's header, footer and popups, "related posts" cards, logos and tracking pixels.
// Pages built with Elementor (most client sites) are read by section; other pages use the <main>/<article> part.
import { createHash } from 'node:crypto'
import { and, eq, gte, isNotNull, lte } from 'drizzle-orm'
import { db } from './common'
import { clients, contentItems, type PageImage } from '../db/schema'
import { saveImage } from '../lib/media'

const MAX_IMAGES = 40
const decode = (t: string) => t.replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#8217;/g, '’').replace(/&#8211;/g, '–')
const attr = (tag: string, name: string) => { const m = new RegExp(`\\s${name}="([^"]*)"`, 'i').exec(tag); return m ? decode(m[1]) : null }

// the best address for an <img>: lazy-load attributes first, then the largest srcset entry, then src
function imageUrl(tag: string, page: string) {
  const set = attr(tag, 'data-srcset') ?? attr(tag, 'srcset')
  const largest = set?.split(',').map((s) => s.trim().split(/\s+/)).filter((p) => p[0]).sort((a, b) => parseInt(b[1] ?? '0') - parseInt(a[1] ?? '0'))[0]?.[0]
  const raw = attr(tag, 'data-src') ?? attr(tag, 'data-lazy-src') ?? largest ?? attr(tag, 'src')
  if (!raw || raw.startsWith('data:')) return null
  try { const u = new URL(raw, page); return u.protocol === 'https:' ? u.href : null } catch { return null }
}

export function pageImages(html: string, page: string): { url: string; alt: string; featured: boolean }[] {
  const out: { url: string; alt: string; featured: boolean }[] = [], seen = new Set<string>()
  const elementor = /data-elementor-type="/.test(html)
  // without Elementor, look only inside <main> or <article>
  const scope = elementor ? html : (/<main[\s>][\s\S]*<\/main>/i.exec(html)?.[0] ?? /<article[\s>][\s\S]*<\/article>/i.exec(html)?.[0] ?? '')
  for (const m of scope.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0], before = scope.slice(0, m.index)
    let featured = false
    if (elementor) {
      const section = [...before.matchAll(/data-elementor-type="([^"]+)"/g)].pop()?.[1]
      if (!section || ['header', 'footer', 'popup'].includes(section)) continue
      const widget = [...before.matchAll(/data-widget_type="([^"]+)"/g)].pop()?.[1] ?? ''
      if (/^(posts|archive-posts|loop-grid|loop-carousel|nav-menu|site-logo|theme-site-logo)\./.test(widget)) continue
      featured = widget.startsWith('theme-post-featured-image')
    }
    const url = imageUrl(tag, page), alt = (attr(tag, 'alt') ?? '').trim()
    if (!url || /logo/i.test(alt) || /logo|\/emoji\/|gravatar|facebook\.com\/tr/i.test(url)) continue
    const w = parseInt(attr(tag, 'width') ?? ''), h = parseInt(attr(tag, 'height') ?? '')
    if ((w && w < 80) || (h && h < 80)) continue // icons
    const key = url.replace(/\?.*$/, '').replace(/-\d+x\d+(?=\.\w+$)/, '')
    if (seen.has(key)) continue
    seen.add(key); out.push({ url, alt, featured })
    if (out.length >= MAX_IMAGES) break
  }
  return out
}

export type PageImagesResult = { pages: number; images: number; updated: number; failed: { title: string; why: string }[] }

export async function syncPageImages(opts: { write: boolean; from: string; to?: string; only?: string; log?: (line: string) => void }): Promise<PageImagesResult> {
  const log = opts.log ?? (() => {})
  for (const [k, v] of [['--from', opts.from], ['--to', opts.to]] as const) if (v && !/^\d{4}-\d{2}$/.test(v)) throw new Error(`${k} must look like 2026-12`)
  const rows = await db.select({ it: contentItems }).from(contentItems).innerJoin(clients, eq(clients.id, contentItems.clientId))
    .where(and(isNotNull(contentItems.liveUrl), opts.from ? gte(contentItems.period, `${opts.from}-01`) : undefined, opts.to ? lte(contentItems.period, `${opts.to}-01`) : undefined, opts.only ? eq(clients.slug, opts.only) : undefined))
  const res: PageImagesResult = { pages: 0, images: 0, updated: 0, failed: [] }
  log(`Reading ${rows.length} live pages…`)
  let next = 0
  const worker = async () => {
    while (next < rows.length) {
      const { it } = rows[next++], name = it.title || it.keyword || it.id, page = it.liveUrl!.trim()
      if (!/^https?:\/\//i.test(page)) { res.failed.push({ title: name, why: 'the live URL isn’t a web address' }); continue }
      let html: string
      try {
        const r = await fetch(page, { redirect: 'follow', signal: AbortSignal.timeout(30_000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; WhisselHub/1.0)' } })
        if (!r.ok) { res.failed.push({ title: name, why: r.status === 404 ? 'the live page isn’t up (404)' : `the live page answered ${r.status}` }); continue }
        html = await r.text()
      } catch (e) { res.failed.push({ title: name, why: e instanceof Error ? e.message : String(e) }); continue }
      res.pages++
      const found = pageImages(html, page)
      res.images += found.length
      log(`  ${name}: ${found.length} image${found.length === 1 ? '' : 's'}`)
      if (!opts.write) continue
      const saved: PageImage[] = []
      for (const f of found) {
        const name16 = `web-${createHash('sha1').update(f.url.replace(/\?.*$/, '')).digest('hex').slice(0, 16)}`
        try { saved.push({ src: await saveImage(it.id, name16, f.url), alt: f.alt, from: f.url, ...(f.featured ? { featured: true } : {}) }) }
        catch (e) { res.failed.push({ title: `${name} (an image)`, why: e instanceof Error ? e.message : String(e) }) }
      }
      // pageImages isn't a field anyone edits, so this doesn't count as a hub edit (updatedAt is left alone)
      await db.update(contentItems).set({ pageImages: saved, pageImagesAt: new Date() }).where(eq(contentItems.id, it.id))
      res.updated++
    }
  }
  await Promise.all([worker(), worker(), worker()])
  return res
}
