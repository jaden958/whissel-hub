// Imports SEO deliverables from the Google Sheets (see sheets.ts).
//   pnpm sheets:import                  preview: what would be added or updated, changes nothing
//   pnpm sheets:import --write          does it
//   pnpm sheets:import --client=<slug>  one client only
// Safe to run again: rows already imported are updated, never duplicated. A deliverable's status is only
// taken from the sheet while nobody has moved it in the hub yet (no status_log entry); after that the hub wins.
import { and, eq, inArray, isNotNull } from 'drizzle-orm'
import { clients, contentItems, statusLog } from '../db/schema'
import { db, pg, chunks } from './common'
import { clientSheets, matchClient, readClientSheet, type Row } from './sheets'

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1]
const write = process.argv.includes('--write'), only = arg('client')
const LIVE = ['published', 'optimized']

async function main() {
  const list = await db.select().from(clients)
  const sheets = await clientSheets()
  let added = 0, updated = 0, kept = 0
  for (const s of sheets) {
    const c = matchClient(s.name, list)
    if (only && c?.slug !== only) continue
    if (!c) { console.log(`\n${s.name}: no matching client in the hub, skipped`); continue }
    const { rows, skipped } = await readClientSheet(s.id)
    const existing = await db.select({ id: contentItems.id, key: contentItems.importKey }).from(contentItems)
      .where(and(eq(contentItems.clientId, c.id), isNotNull(contentItems.importKey)))
    const byKey = new Map(existing.map((e) => [e.key!, e.id]))
    const touched = new Set((existing.length ? await db.selectDistinct({ id: statusLog.itemId }).from(statusLog)
      .where(inArray(statusLog.itemId, existing.map((e) => e.id))) : []).map((t) => t.id))

    report(c.name, rows, skipped, byKey)
    const fresh = rows.filter((r) => !byKey.has(r.key)), again = rows.filter((r) => byKey.has(r.key))
    added += fresh.length; updated += again.length
    if (!write) continue

    await db.transaction(async (tx) => {
      for (const part of chunks(fresh, 500)) await tx.insert(contentItems).values(part.map((r) => ({ clientId: c.id, importKey: r.key, ...fields(r), status: r.status })))
      for (const r of again) {
        const id = byKey.get(r.key)!, keep = touched.has(id)
        if (keep) kept++
        await tx.update(contentItems).set({ ...fields(r), ...(keep ? {} : { status: r.status }), updatedAt: new Date() }).where(eq(contentItems.id, id))
      }
    })
  }
  console.log(`\n${write ? 'Done' : 'Preview only, nothing changed'}: ${added} to add, ${updated} already in the hub${write && kept ? ` (${kept} kept their hub status)` : ''}.`)
  if (!write) console.log('Run again with --write to import.')
}

const fields = (r: Row) => ({
  kind: r.kind, period: r.period, category: r.category, keyword: r.keyword, title: r.title, docUrl: r.docUrl, liveUrl: r.liveUrl, indexStatus: r.indexStatus, refreshStatus: r.refreshStatus,
  publishedAt: LIVE.includes(r.status) && r.period ? new Date(`${r.period}T12:00:00-05:00`) : null,
})

function report(name: string, rows: Row[], skipped: string[], byKey: Map<string, string>) {
  console.log(`\n${name}: ${rows.length} deliverables (${rows.filter((r) => !byKey.has(r.key)).length} new)`)
  const kinds = [...new Set(rows.map((r) => r.kind))]
  for (const k of kinds) {
    const mine = rows.filter((r) => r.kind === k), dates = mine.map((r) => r.period).filter(Boolean).sort()
    const by = Object.entries(mine.reduce<Record<string, number>>((a, r) => ({ ...a, [r.status]: (a[r.status] ?? 0) + 1 }), {})).map(([s, n]) => `${s} ${n}`).join(', ')
    console.log(`  ${k.padEnd(11)} ${String(mine.length).padStart(4)}  ${dates[0]?.slice(0, 7) ?? '?'} → ${dates.at(-1)?.slice(0, 7) ?? '?'}  ${by}${mine.some((r) => !r.period) ? `  (${mine.filter((r) => !r.period).length} without a month)` : ''}`)
  }
  const odd = [...new Set(rows.filter((r) => r.rawStatus && r.status === 'planned' && !/^to.?do$/i.test(r.rawStatus)).map((r) => r.rawStatus))]
  if (odd.length) console.log(`  unrecognised statuses (treated as Planned): ${odd.join(', ')}`)
  console.log(`  tabs not read: ${skipped.join(', ') || 'none'}`)
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1 }).finally(() => pg.end())
