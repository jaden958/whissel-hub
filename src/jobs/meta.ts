// Meta (Facebook and Instagram) ads → ad_metrics_daily, ads_current and report_monthly 'meta'.
// Needs META_ACCESS_TOKEN: a system-user token from the agency's Business Manager with ads_read on the client ad accounts.
import type { RunningAd } from '../db/schema'
import { getJson, dayIn, monthRange, num, round, type Client } from './common'
import { saveDaily, saveRunning, saveReport } from './ads'

const VERSION = () => process.env.META_API_VERSION || 'v26.0'
export const metaReady = () => !!process.env.META_ACCESS_TOKEN

/* eslint-disable @typescript-eslint/no-explicit-any -- Graph API rows are loosely typed JSON */
// every page of a Graph API list (the token goes in a header, so it never ends up in a logged URL)
async function graph(path: string, params: Record<string, string>): Promise<any[]> {
  const headers = { authorization: `Bearer ${process.env.META_ACCESS_TOKEN}` }
  let url: string | undefined = `https://graph.facebook.com/${VERSION()}/${path}?${new URLSearchParams({ limit: '500', ...params })}`
  const out: any[] = []
  for (let page = 0; url && page < 50; page++) {
    const r: { data?: any[]; paging?: { next?: string } } = await getJson(url, { headers })
    out.push(...(r.data ?? []))
    url = r.paging?.next
  }
  return out
}

type Action = { action_type: string; value: string }
// Meta reports the same result under several names; take the first one present so nothing is counted twice
const pick = (list: Action[] | undefined, types: string[]) => { for (const t of types) { const a = list?.find((x) => x.action_type === t); if (a) return num(a.value) } return 0 }
const PURCHASE = ['omni_purchase', 'purchase', 'offsite_conversion.fb_pixel_purchase']
const LEAD = ['lead', 'onsite_conversion.lead_grouped', 'offsite_conversion.fb_pixel_lead']
const LPV = ['landing_page_view', 'omni_landing_page_view']
const range = (since: string, until: string) => JSON.stringify({ since, until })
const ACTIVE = JSON.stringify([{ field: 'ad.effective_status', operator: 'IN', value: ['ACTIVE'] }])

export async function syncMeta(c: Client, days: number, months: string[]) {
  const act = `act_${String(c.metaAdAccount).replace(/\D/g, '')}`, start = dayIn(days), end = dayIn(1)
  const [daily, active, adStats] = await Promise.all([
    graph(`${act}/insights`, { level: 'account', time_increment: '1', time_range: range(start, end), fields: 'spend,impressions,clicks,actions,action_values,account_currency' }),
    graph(`${act}/ads`, { effective_status: JSON.stringify(['ACTIVE']), fields: 'id,name,adset{name},campaign{name},creative{thumbnail_url}' }),
    graph(`${act}/insights`, { level: 'ad', time_range: range(dayIn(28), end), filtering: ACTIVE, fields: 'ad_id,spend,impressions,clicks,ctr,cpc,actions,action_values' }),
  ])
  const currency = daily[0]?.account_currency || 'CAD'
  await saveDaily(c.id, 'meta', start, end, daily.map((r) => ({
    day: r.date_start, spend: num(r.spend), impressions: num(r.impressions), clicks: num(r.clicks),
    conversions: pick(r.actions, PURCHASE) + pick(r.actions, LEAD), conversionValue: pick(r.action_values, PURCHASE), landingPageViews: pick(r.actions, LPV),
  })), currency, active.length)

  const stats = new Map(adStats.map((s) => [String(s.ad_id), s]))
  await saveRunning(c.id, 'meta', active.map((a): RunningAd => {
    const s = stats.get(String(a.id)) ?? {}
    return {
      id: String(a.id), name: a.name, line2: a.adset?.name, campaign: a.campaign?.name, thumb: a.creative?.thumbnail_url,
      spend: num(s.spend), impressions: num(s.impressions), clicks: num(s.clicks), ctr: s.ctr ? round(num(s.ctr)) : undefined, cpc: s.cpc ? round(num(s.cpc)) : undefined,
      conversions: pick(s.actions, PURCHASE) + pick(s.actions, LEAD), value: pick(s.action_values, PURCHASE), lpv: pick(s.actions, LPV),
    }
  }))

  for (const month of months) {
    const r = monthRange(month)
    if (!r) continue
    const [tot, ads] = await Promise.all([
      graph(`${act}/insights`, { level: 'account', time_range: range(...r), fields: 'spend,impressions,unique_ctr,cpm,actions' }),
      graph(`${act}/insights`, { level: 'ad', time_range: range(...r), fields: 'ad_name,clicks,impressions,cpc,ctr,actions', sort: 'clicks_descending' }),
    ])
    const t = tot[0] ?? {}
    await saveReport(c.id, month, 'meta', {
      kpis: { spend: num(t.spend), purchases: pick(t.actions, PURCHASE), impressions: num(t.impressions), unique_ctr: round(num(t.unique_ctr)), cpm: round(num(t.cpm)), lpv: pick(t.actions, LPV) },
      ads: ads.slice(0, 25).map((a) => ({
        name: a.ad_name, clicks: num(a.clicks), impressions: num(a.impressions), cpc: a.cpc ? round(num(a.cpc)) : null, ctr: a.ctr ? round(num(a.ctr)) : null,
        lpv: pick(a.actions, LPV), purchases: pick(a.actions, PURCHASE),
      })),
    })
  }
  return `${daily.length} days with spend, ${active.length} ads running, ${months.length} month reports`
}
