import Link from 'next/link'
import { and, asc, desc, eq, gte } from 'drizzle-orm'
import { db } from '@/db'
import { analyticsDaily, pageMetrics } from '@/db/schema'
import { seoClient, clientItems } from '@/lib/seoData'
import { compact, pct, ago, shortDay } from '@/lib/format'
import { itemName, pageKeyOf, typeOne } from '@/lib/seo'
import { Change } from '@/components/Stat'
import { DailyChart } from '@/components/DailyChart'

const PERIODS = [['28', 'Last 28 days'], ['90', 'Last 90 days'], ['365', 'Last 365 days']] as const

// a client's search numbers: Search Console, GA4 and AIclicks (team and portal)
export async function AnalyticsView({ slug, sp, portal }: { slug: string; sp: { p?: string }; portal?: boolean }) {
  const client = await seoClient(slug), days = Number(PERIODS.find(([k]) => k === sp.p)?.[0] ?? 28)
  const start = new Date(Date.now() - 2 * days * 864e5).toISOString().slice(0, 10), mid = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10)
  const [rows, pages, items] = await Promise.all([
    db.select().from(analyticsDaily).where(and(eq(analyticsDaily.clientId, client.id), gte(analyticsDaily.day, start))).orderBy(asc(analyticsDaily.day)),
    db.select().from(pageMetrics).where(eq(pageMetrics.clientId, client.id)).orderBy(desc(pageMetrics.clicks)).limit(25),
    clientItems(client.id),
  ])
  const cur = rows.filter((r) => r.day >= mid), prev = rows.filter((r) => r.day < mid)
  const sum = (l: typeof rows, f: (r: (typeof rows)[number]) => number | null) => { const v = l.map(f).filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) : null }
  const avg = (l: typeof rows, f: (r: (typeof rows)[number]) => number | null) => { const v = l.map(f).filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null }
  const tiles = [
    { l: 'Clicks from Google', v: sum(cur, (r) => r.clicks), p: sum(prev, (r) => r.clicks), f: compact },
    { l: 'Times shown', v: sum(cur, (r) => r.impressions), p: sum(prev, (r) => r.impressions), f: compact },
    { l: 'Avg position', v: avg(cur, (r) => r.position), p: avg(prev, (r) => r.position), f: (x: number) => x.toFixed(1), lower: true },
    { l: 'Visits from search', v: sum(cur, (r) => r.organicSessions), p: sum(prev, (r) => r.organicSessions), f: compact },
    { l: 'Leads from search', v: sum(cur, (r) => r.organicKeyEvents), p: sum(prev, (r) => r.organicKeyEvents), f: compact },
    { l: 'AI visibility', v: avg(cur, (r) => r.aiVisibility), p: avg(prev, (r) => r.aiVisibility), f: (x: number) => `${x.toFixed(1)}%`, pts: true },
  ]
  const byKey = new Map(items.filter((i) => i.liveUrl).map((i) => [pageKeyOf(i.liveUrl), i]))
  const connected = client.gscSite || client.ga4Property || client.aiclicksDomain
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="sm">{connected ? <>Numbers updated {ago(client.analyticsSyncedAt)}{!portal && client.analyticsError && <span className="text-red"> · Problem: {client.analyticsError}</span>}</> : portal ? 'Your search numbers show here once we’ve connected Search Console and Google Analytics.' : <>Not connected. <Link href={`/agency/clients/${slug}/connections`} className="text-orange-soft">Connect Search Console, GA4 and AIclicks</Link></>}</p>
        <nav className="chips" aria-label="Period">{PERIODS.map(([k, l]) => <Link key={k} href={`?p=${k}`} aria-current={days === Number(k) ? 'page' : undefined}>{l}</Link>)}</nav>
      </div>
      <div className="stats grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        {tiles.map((t) => <div key={t.l} className="stat"><span>{t.l}</span><b>{t.v == null ? '—' : t.f(t.v)}</b><small>{t.v != null && t.p != null ? <>vs the {days} days before <Change value={t.pts ? t.v - t.p : t.lower ? t.p - t.v : pct(t.v, t.p)} unit={t.pts ? ' pts' : t.lower ? '' : '%'} digits={t.pts || t.lower ? 1 : 0} /></> : 'No earlier numbers'}</small></div>)}
      </div>
      <section className="panel mb-4"><h2>Clicks from Google per day</h2><DailyChart label="Clicks" points={cur.filter((r) => r.clicks != null).map((r) => [r.day, r.clicks!])} /></section>
      <section className="panel">
        <h2>Top pages</h2>
        {pages.length ? <div className="overflow-x-auto"><table className="table">
          <thead><tr><th>Page</th><th>Deliverable</th><th className="num">Clicks</th><th className="num">Times shown</th><th className="num">Avg position</th></tr></thead>
          <tbody>{pages.map((p) => { const it = byKey.get(p.pageKey)
            return <tr key={p.pageKey}><td className="max-w-md truncate"><a href={p.page} target="_blank" rel="noopener noreferrer" className="text-orange-soft">{p.pageKey.replace(/^[^/]+/, '') || '/'}</a></td><td>{it ? <Link href={portal ? `/portal/${slug}/items/${it.id}` : `/seo/items/${it.id}`} className="no-underline hover:underline">{itemName(it)} <span className="sm">· {typeOne(client, it.kind)}</span></Link> : <span className="sm">—</span>}</td><td className="num">{p.clicks.toLocaleString('en-CA')}</td><td className="num">{p.impressions.toLocaleString('en-CA')}</td><td className="num">{p.position?.toFixed(1) ?? '—'}</td></tr> })}</tbody>
        </table></div> : <p className="text-muted">No page numbers yet.</p>}
        {pages[0]?.periodStart && <p className="sm mt-2">Search Console, {shortDay(pages[0].periodStart)} to {shortDay(pages[0].periodEnd)}.</p>}
      </section>
    </>
  )
}
