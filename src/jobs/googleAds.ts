// Google Ads → ad_metrics_daily, ads_current and report_monthly 'google'.
// Needs the Google sign-in (see google.ts) with the Google Ads API enabled in its Cloud project, and GOOGLE_ADS_LOGIN_CUSTOMER_ID
// (the manager account). GOOGLE_ADS_DEVELOPER_TOKEN is optional: Google no longer requires one, but it is still sent if set.
import type { RunningAd } from '../db/schema'
import { getJson, dayIn, monthRange, num, round, type Client } from './common'
import { hasOAuth, oauthToken } from './google'
import { saveDaily, saveRunning, saveReport } from './ads'

const VERSION = () => process.env.GOOGLE_ADS_API_VERSION || 'v26'
export const googleAdsReady = () => hasOAuth()

/* eslint-disable @typescript-eslint/no-explicit-any -- GAQL rows are loosely typed JSON */
async function gaql(customer: string, query: string): Promise<any[]> {
  const e = process.env, token = await oauthToken()
  const login = (e.GOOGLE_ADS_LOGIN_CUSTOMER_ID || '').replace(/\D/g, '')
  const batches = await getJson<{ results?: any[] }[]>(`https://googleads.googleapis.com/${VERSION()}/customers/${customer}/googleAds:searchStream`, {
    method: 'POST', body: JSON.stringify({ query }),
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(e.GOOGLE_ADS_DEVELOPER_TOKEN ? { 'developer-token': e.GOOGLE_ADS_DEVELOPER_TOKEN } : {}), ...(login ? { 'login-customer-id': login } : {}) },
  })
  return batches.flatMap((b) => b.results ?? [])
}

const money = (micros: unknown) => round(num(micros) / 1e6)
const ENABLED = `ad_group_ad.status = 'ENABLED' AND ad_group.status = 'ENABLED' AND campaign.status = 'ENABLED'`
const AD_FIELDS = `ad_group_ad.ad.id, ad_group_ad.ad.name, ad_group_ad.ad.type, ad_group_ad.ad.final_urls, ad_group_ad.ad.responsive_search_ad.headlines,
  ad_group.name, campaign.name, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions, metrics.conversions_value`
const adName = (r: any) => r.adGroupAd?.ad?.name || r.adGroupAd?.ad?.responsiveSearchAd?.headlines?.[0]?.text || `${String(r.adGroupAd?.ad?.type || 'Google').toLowerCase().replace(/_/g, ' ')} ad`

// Phone calls (from call assets and call ads) are only reported per campaign, not on the account row.
// Accounts without call tracking can reject the field, so a failure here counts as no calls rather than failing the pull.
async function callsByDay(cid: string, from: string, to: string): Promise<Map<string, number>> {
  const out = new Map<string, number>()
  try {
    for (const r of await gaql(cid, `SELECT segments.date, metrics.phone_calls FROM campaign WHERE segments.date BETWEEN '${from}' AND '${to}' AND metrics.phone_calls > 0`))
      out.set(r.segments.date, (out.get(r.segments.date) ?? 0) + num(r.metrics?.phoneCalls))
  } catch { /* no call data for this account */ }
  return out
}

export async function syncGoogleAds(c: Client, days: number, months: string[]) {
  const cid = String(c.googleAdsCustomer).replace(/\D/g, ''), start = dayIn(days), end = dayIn(1)
  const [daily, active, ads] = await Promise.all([
    gaql(cid, `SELECT segments.date, customer.currency_code, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions, metrics.conversions_value
      FROM customer WHERE segments.date BETWEEN '${start}' AND '${end}'`),
    gaql(cid, `SELECT ad_group_ad.ad.id FROM ad_group_ad WHERE ${ENABLED}`),
    gaql(cid, `SELECT ${AD_FIELDS} FROM ad_group_ad WHERE ${ENABLED} AND segments.date BETWEEN '${dayIn(28)}' AND '${end}'`),
  ])
  const calls = await callsByDay(cid, start, end)
  const currency = daily[0]?.customer?.currencyCode || 'CAD'
  await saveDaily(c.id, 'google', start, end, daily.map((r) => ({
    day: r.segments.date, spend: money(r.metrics?.costMicros), impressions: num(r.metrics?.impressions), clicks: num(r.metrics?.clicks),
    conversions: num(r.metrics?.conversions), conversionValue: num(r.metrics?.conversionsValue), calls: calls.get(r.segments.date) ?? 0,
  })), currency, active.length)

  await saveRunning(c.id, 'google', ads.map((r): RunningAd => {
    const m = r.metrics ?? {}, spend = money(m.costMicros), clicks = num(m.clicks), impressions = num(m.impressions)
    return {
      id: String(r.adGroupAd?.ad?.id ?? ''), name: adName(r), line2: r.adGroup?.name, campaign: r.campaign?.name, url: r.adGroupAd?.ad?.finalUrls?.[0],
      spend, impressions, clicks, conversions: num(m.conversions), value: num(m.conversionsValue),
      ctr: impressions ? round((clicks / impressions) * 100) : undefined, cpc: clicks ? round(spend / clicks) : undefined,
    }
  }))

  for (const month of months) {
    const range = monthRange(month)
    if (!range) continue
    const [tot, monthAds] = await Promise.all([
      gaql(cid, `SELECT metrics.cost_micros, metrics.conversions, metrics.conversions_value FROM customer WHERE segments.date BETWEEN '${range[0]}' AND '${range[1]}'`),
      gaql(cid, `SELECT ${AD_FIELDS} FROM ad_group_ad WHERE segments.date BETWEEN '${range[0]}' AND '${range[1]}' AND metrics.impressions > 0 ORDER BY metrics.cost_micros DESC LIMIT 25`),
    ])
    const t = tot[0]?.metrics ?? {}
    await saveReport(c.id, month, 'google', {
      kpis: { cost: money(t.costMicros), conversions: num(t.conversions), value: num(t.conversionsValue), calls: [...(await callsByDay(cid, range[0], range[1])).values()].reduce((a, b) => a + b, 0) },
      ads: monthAds.map((r) => {
        const m = r.metrics ?? {}, cost = money(m.costMicros), clicks = num(m.clicks), conv = num(m.conversions)
        return {
          name: adName(r), line2: [r.campaign?.name, r.adGroup?.name].filter(Boolean).join(' · '), clicks, conversions: conv, cost, value: num(m.conversionsValue),
          cpc: clicks ? round(cost / clicks) : null, conv_rate: clicks ? round((conv / clicks) * 100) : null, cost_per_conv: conv ? round(cost / conv) : null,
        }
      }),
    })
  }
  return `${daily.length} days, ${active.length} ads running, ${months.length} month reports`
}
