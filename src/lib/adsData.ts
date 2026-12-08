// Ad numbers for the Marketing Hub, from the nightly ad syncs. Callers check permissions first (lib/perm).
import 'server-only'
import { and, eq, gte, sql } from 'drizzle-orm'
import { db } from '@/db'
import { adMetricsDaily, adsCurrent, leads, type RunningAd } from '@/db/schema'

const iso = (d: Date) => d.toISOString().slice(0, 10)

export type AdPerf = {
  spend: number; prevSpend: number | null; conversions: number; prevConversions: number | null; value: number; clicks: number; impressions: number
  currency: string; activeAds: number; platforms: Record<string, { activeAds: number; spend: number }>
  daily: [string, number][]; avgDaily7: number; through: string | null; spendLast: number
  cpa: number | null; prevCpa: number | null; roas: number | null
}

// last N days against the N days before, per client (or one client)
export async function adPerformance(days = 28, clientId?: string) {
  const now = new Date(), start = iso(new Date(now.getTime() - days * 864e5)), prevStart = iso(new Date(now.getTime() - 2 * days * 864e5))
  const rows = await db.select().from(adMetricsDaily).where(and(gte(adMetricsDaily.day, prevStart), clientId ? eq(adMetricsDaily.clientId, clientId) : undefined)).orderBy(adMetricsDaily.day)
  const out = new Map<string, AdPerf>()
  for (const cid of new Set(rows.map((r) => r.clientId))) {
    const mine = rows.filter((r) => r.clientId === cid), cur = mine.filter((r) => r.day >= start), prev = mine.filter((r) => r.day < start)
    const sum = (l: typeof rows, f: (r: (typeof rows)[number]) => number) => l.reduce((a, r) => a + (Number(f(r)) || 0), 0)
    const byDay = new Map<string, number>(); for (const r of cur) byDay.set(r.day, (byDay.get(r.day) ?? 0) + r.spend)
    const daily = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0]))
    const platforms: AdPerf['platforms'] = {}
    for (const p of new Set(mine.map((r) => r.platform))) {
      const pr = mine.filter((r) => r.platform === p), last = pr.at(-1)
      platforms[p] = { activeAds: last?.activeAds ?? 0, spend: sum(cur.filter((r) => r.platform === p), (r) => r.spend) }
    }
    const spend = sum(cur, (r) => r.spend), conv = sum(cur, (r) => r.conversions), value = sum(cur, (r) => r.conversionValue)
    const pSpend = prev.length ? sum(prev, (r) => r.spend) : null, pConv = prev.length ? sum(prev, (r) => r.conversions) : null
    out.set(cid, {
      spend, prevSpend: pSpend, conversions: conv, prevConversions: pConv, value, clicks: sum(cur, (r) => r.clicks), impressions: sum(cur, (r) => r.impressions),
      currency: mine[0]?.currency ?? 'CAD', activeAds: Object.values(platforms).reduce((a, p) => a + p.activeAds, 0), platforms,
      daily, avgDaily7: daily.slice(-7).reduce((a, d) => a + d[1], 0) / Math.max(1, Math.min(7, daily.length)), through: daily.at(-1)?.[0] ?? null, spendLast: daily.at(-1)?.[1] ?? 0,
      cpa: conv ? spend / conv : null, prevCpa: pConv && pSpend != null ? pSpend / pConv : null, roas: value && spend ? value / spend : null,
    })
  }
  return out
}

// the ads running right now for a client, every platform
export async function runningAds(clientId: string) {
  const rows = await db.select().from(adsCurrent).where(eq(adsCurrent.clientId, clientId))
  return { ads: rows.flatMap((r) => (r.data.ads ?? []).map((a): RunningAd & { platform: string } => ({ ...a, platform: r.platform }))), syncedAt: rows.map((r) => r.syncedAt).sort((a, b) => b.getTime() - a.getTime())[0] ?? null }
}

// leads per client per month for a year (spam left out)
export async function leadsByMonth(year: number) {
  return db.select({
    clientId: leads.clientId, month: sql<number>`extract(month from ${leads.receivedAt} at time zone 'America/Toronto')::int`,
    n: sql<number>`count(*) filter (where ${leads.status} <> 'spam')::int`, won: sql<number>`count(*) filter (where ${leads.status} = 'won')::int`,
  }).from(leads).where(sql`extract(year from ${leads.receivedAt} at time zone 'America/Toronto') = ${year}`).groupBy(leads.clientId, sql`2`)
}
