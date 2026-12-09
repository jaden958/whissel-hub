import Link from 'next/link'
import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import { contentItems } from '@/db/schema'
import { portalPage, VISIBLE } from '@/lib/portal'
import { adPerformance, runningAds } from '@/lib/adsData'
import { compact, money, PLAT, MKT_KINDS } from '@/lib/format'
import { addMonths, thisMonth, monthLabel, itemName, typeOne, cap } from '@/lib/seo'
import { SpendBars, AdThumb } from '@/components/ads'
import { LeadsPanel } from '@/components/LeadsPanel'
import { MarketingNav } from './MarketingNav'

// the client's marketing at a glance: ads, what's waiting for them, leads and the latest report
export default async function PortalMarketing({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await portalPage(slug, (c) => c.marketing)
  if (ctx.locked) return null
  const { client } = ctx, base = `/portal/${slug}/marketing`
  const [perf, items, { ads }] = await Promise.all([adPerformance(28, client.id), db.select().from(contentItems).where(and(eq(contentItems.clientId, client.id), inArray(contentItems.kind, MKT_KINDS), inArray(contentItems.status, VISIBLE))), runningAds(client.id)])
  const A = perf.get(client.id), cur = A?.currency ?? 'CAD', waiting = items.filter((i) => i.status === 'client_review')
  const n = (l: string[]) => items.filter((i) => l.includes(i.status)).length, last = addMonths(thisMonth(), -1)
  return (
    <>
      <h1 className="mb-5">Marketing</h1>
      <MarketingNav base={base} report={client.reportInPortal} leads={client.leadsInPortal} />
      {A ? (
        <div className="stats grid-cols-2 lg:grid-cols-4">
          <div className="stat"><span>Ads running</span><b>{A.activeAds}</b><small>{Object.entries(A.platforms).filter(([, p]) => p.activeAds || p.spend).map(([k]) => PLAT[k]).join(' · ') || '—'}</small></div>
          <div className="stat"><span>Spend · 28 days</span><b>{money(A.spend, cur)}</b><small>{money(A.avgDaily7, cur)} a day lately</small></div>
          <div className="stat"><span>{A.roas != null ? 'Return on ad spend' : 'Cost per lead'}</span><b>{A.roas != null ? `${A.roas.toFixed(2)}×` : A.cpa != null ? money(A.cpa, cur) : '—'}</b><small>{compact(A.conversions)} {A.roas != null ? 'conversions' : 'leads'}</small></div>
          <div className="stat"><span>Clicks · 28 days</span><b>{compact(A.clicks)}</b><small>{A.impressions ? `${((A.clicks / A.impressions) * 100).toFixed(2)}% click rate` : '—'}</small></div>
        </div>
      ) : <p className="panel mb-4 text-muted">Your ad numbers will show here once your campaigns are connected.</p>}
      {waiting.length > 0 && (
        <section className="panel mb-4 border-orange">
          <div className="mb-3 flex items-center justify-between gap-3"><h2 className="m-0">Waiting for your approval ({waiting.length})</h2><Link href={`/portal/${slug}/items/${waiting[0].id}?run=1`} className="btn btn-primary btn-sm">Review now</Link></div>
          <ul className="grid gap-1">{waiting.map((i) => <li key={i.id}><Link href={`/portal/${slug}/items/${i.id}`} className="flex justify-between gap-3 rounded-md px-2 py-1.5 no-underline hover:bg-panel-2"><b>{i.title || i.keyword || itemName(i)}</b><span className="text-sm text-muted">{cap(typeOne(client, i.kind))}</span></Link></li>)}</ul>
        </section>
      )}
      {client.leadsInPortal && <div className="mb-4"><LeadsPanel clientId={client.id} href={`${base}/leads`} portal /></div>}
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="grid content-start gap-4">
          {A && A.daily.length > 0 && <section className="panel"><div className="mb-3 flex justify-between gap-3"><h2 className="m-0">Daily spend</h2><span className="sm">last 28 days · {money(A.spend, cur)}</span></div><SpendBars daily={A.daily} currency={cur} height={90} /></section>}
          {client.reportInPortal && ads.length > 0 && (
            <section className="panel">
              <div className="mb-3 flex items-center justify-between gap-3"><h2 className="m-0">Top ads right now</h2><Link href={`${base}/ads`} className="btn btn-sm">All ads →</Link></div>
              <ul className="grid gap-2">{[...ads].sort((a, b) => b.spend - a.spend).slice(0, 4).map((a, k) => (
                <li key={k} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 rounded-lg bg-[#1b1b1b] px-3 py-2"><div className="flex min-w-0 items-center gap-3"><AdThumb thumb={a.thumb} platform={a.platform} /><div className="grid min-w-0"><b className="truncate text-sm">{a.name}</b><span className="text-xs text-muted">{PLAT[a.platform]}</span></div></div>
                  {[[compact(a.clicks), 'clicks'], [compact(a.conversions), 'conv.']].map(([v, l]) => <div key={l} className="text-right"><b className="text-sm">{v}</b><div className="text-[11px] text-muted">{l}</div></div>)}</li>))}</ul>
            </section>
          )}
        </div>
        <div className="grid content-start gap-4">
          <section className="panel"><h2>Your creative</h2><div className="grid grid-cols-2 gap-2">{([['Waiting for you', ['client_review']], ['We’re revising', ['changes_requested']], ['Approved', ['approved', 'scheduled']], ['Live', ['published', 'optimized']]] as const).map(([l, s]) => <div key={l} className="grid rounded-lg bg-[#1b1b1b] px-3 py-2.5"><b className="font-display text-3xl leading-none font-normal">{n([...s])}</b><span className="mt-1 text-xs text-muted">{l}</span></div>)}</div></section>
          {client.reportInPortal && <Link href={`${base}/report?m=${last.slice(0, 7)}`} className="panel grid gap-1 no-underline hover:ring-1 hover:ring-orange"><b className="font-display text-[22px] font-normal">{monthLabel(last)} report</b><span className="sm">Facebook Ads, Google Ads and Google Analytics for the month →</span></Link>}
        </div>
      </div>
    </>
  )
}
