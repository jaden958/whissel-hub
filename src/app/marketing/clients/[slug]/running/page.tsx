import Link from 'next/link'
import { seoClient } from '@/lib/seoData'
import { runningAds } from '@/lib/adsData'
import { compact, money, PLAT } from '@/lib/format'
import { when } from '@/lib/seo'
import { AdThumb } from '@/components/ads'

const SORTS = [['spend', 'Spend'], ['clicks', 'Clicks'], ['ctr', 'CTR'], ['conversions', 'Conv.'], ['cpa', 'Cost / conv.']] as const
const n = (v: number | null | undefined, dp = 0) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('en-CA', { maximumFractionDigits: dp, minimumFractionDigits: dp }))

// the ads running right now, with their last-28-day numbers
export default async function Ads({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ p?: string; sort?: string }> }) {
  const { slug } = await params, sp = await searchParams
  const client = await seoClient(slug), { ads, syncedAt } = await runningAds(client.id)
  const pf = sp.p && PLAT[sp.p] ? sp.p : '', sort = SORTS.some(([k]) => k === sp.sort) ? sp.sort! : 'spend'
  const base = `/marketing/clients/${slug}/running`, link = (o: Record<string, string>) => { const q = new URLSearchParams({ ...(pf ? { p: pf } : {}), ...(sort !== 'spend' ? { sort } : {}), ...o }); for (const [k, v] of [...q]) if (!v || (k === 'sort' && v === 'spend')) q.delete(k); return `${base}${q.size ? `?${q}` : ''}` }
  const linked = [client.googleAdsCustomer && 'google', client.metaAdAccount && 'meta', client.tiktokAdvertiserId && 'tiktok'].filter(Boolean) as string[]
  if (!ads.length) return <div className="panel text-center"><p className="font-semibold">No running ads to show yet.</p><p className="sm mt-1">{linked.length ? `${linked.map((k) => PLAT[k]).join(' and ')} ${linked.length > 1 ? 'are' : 'is'} linked. Running ads appear after the next sync.` : `Link ${client.name}’s ad accounts in Settings to see the ads running now.`}</p></div>
  const list = ads.filter((a) => !pf || a.platform === pf).map((a) => ({ ...a, ctr: a.ctr ?? (a.impressions ? (a.clicks / a.impressions) * 100 : null), cpc: a.cpc ?? (a.clicks ? a.spend / a.clicks : null), cpa: a.conversions ? a.spend / a.conversions : null, roas: a.spend && a.value ? a.value / a.spend : null }))
  list.sort((a, b) => (sort === 'cpa' ? (a.cpa ?? 1e12) - (b.cpa ?? 1e12) : (Number(b[sort as 'spend']) || 0) - (Number(a[sort as 'spend']) || 0)))
  const sum = (k: 'spend' | 'clicks' | 'impressions' | 'conversions' | 'value') => list.reduce((t, a) => t + (Number(a[k]) || 0), 0)
  const spend = sum('spend'), conv = sum('conversions'), value = sum('value'), clicks = sum('clicks'), impr = sum('impressions')
  const plats = [...new Set(ads.map((a) => a.platform))]
  const th = (k: string, l: string) => <th className="num"><Link href={link({ sort: k })} className={`no-underline ${sort === k ? 'text-orange-soft' : ''}`}>{l}{sort === k ? ' ▾' : ''}</Link></th>
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav className="chips" aria-label="Platform"><Link href={link({ p: '' })} aria-current={pf ? undefined : 'page'}>All<b>{ads.length}</b></Link>{plats.map((k) => <Link key={k} href={link({ p: k })} aria-current={pf === k ? 'page' : undefined}>{PLAT[k]}<b>{ads.filter((a) => a.platform === k).length}</b></Link>)}</nav>
        <span className="sm">Running now · numbers for the last 28 days{syncedAt ? ` · updated ${when(syncedAt)}` : ''}</span>
      </div>
      <div className="stats grid-cols-2 lg:grid-cols-4">
        <div className="stat"><span>Ads running</span><b>{list.length}</b><small>{pf ? PLAT[pf] : plats.map((k) => PLAT[k]).join(' · ')}</small></div>
        <div className="stat"><span>Spend · 28 days</span><b>{money(spend)}</b><small>{money(spend / 28, 'CAD', 2)} a day</small></div>
        <div className="stat"><span>{value ? 'Return on ad spend' : 'Cost per conversion'}</span><b>{value ? `${(value / (spend || 1)).toFixed(2)}×` : conv ? money(spend / conv, 'CAD', 2) : '—'}</b><small>{n(conv, conv % 1 ? 1 : 0)} conversions</small></div>
        <div className="stat"><span>Clicks</span><b>{compact(clicks)}</b><small>{impr ? `${((clicks / impr) * 100).toFixed(2)}% CTR · ${compact(impr)} impressions` : '—'}</small></div>
      </div>
      <div className="panel overflow-x-auto p-1.5"><table className="table">
        <thead><tr><th>Ad</th><th>Campaign</th>{th('spend', 'Spend')}<th className="num">Impr.</th>{th('clicks', 'Clicks')}{th('ctr', 'CTR')}<th className="num">CPC</th>{th('conversions', 'Conv.')}{th('cpa', 'Cost / conv.')}<th className="num">ROAS</th></tr></thead>
        <tbody>{list.map((a, k) => (
          <tr key={k}>
            <td><div className="flex min-w-56 items-center gap-3"><AdThumb thumb={a.thumb} platform={a.platform} /><div className="grid"><b>{a.name || 'Untitled ad'}</b><span className="text-xs text-muted">{PLAT[a.platform]}{a.line2 ? ` · ${a.line2}` : ''}</span></div></div></td>
            <td className="text-muted">{a.campaign}</td><td className="num">{money(a.spend, 'CAD', 2)}</td><td className="num">{n(a.impressions)}</td><td className="num">{n(a.clicks)}</td>
            <td className="num">{a.ctr == null ? '—' : `${a.ctr.toFixed(2)}%`}</td><td className="num">{a.cpc == null ? '—' : money(a.cpc, 'CAD', 2)}</td><td className="num">{n(a.conversions, a.conversions % 1 ? 1 : 0)}</td>
            <td className="num">{a.cpa == null ? '—' : money(a.cpa, 'CAD', 2)}</td><td className="num">{a.roas ? `${a.roas.toFixed(2)}×` : '—'}</td>
          </tr>))}</tbody>
      </table></div>
    </>
  )
}
