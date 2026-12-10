// Writes ad numbers the same way for every platform: daily rows, the ads running now, and the monthly report.
import { and, eq, sql } from 'drizzle-orm'
import { adMetricsDaily, adsCurrent, reportMonthly, type ReportData, type RunningAd } from '../db/schema'
import { db, daysBetween, chunks } from './common'

type Platform = 'google' | 'meta' | 'tiktok'
export type Day = { day: string; spend: number; impressions: number; clicks: number; conversions: number; conversionValue: number; landingPageViews?: number; calls?: number }

// every day in the range gets a row: a linked account with no spend that day is a real zero
export async function saveDaily(clientId: string, platform: Platform, start: string, end: string, days: Day[], currency: string, activeAds: number) {
  const got = new Map(days.map((d) => [d.day, d]))
  const values = daysBetween(start, end).map((day) => {
    const d = got.get(day)
    return {
      clientId, platform, day, currency, spend: d?.spend ?? 0, impressions: d?.impressions ?? 0, clicks: d?.clicks ?? 0, conversions: d?.conversions ?? 0,
      conversionValue: d?.conversionValue ?? 0, landingPageViews: d?.landingPageViews ?? 0, calls: d?.calls ?? 0,
    }
  })
  const set = {
    spend: sql`excluded.spend`, impressions: sql`excluded.impressions`, clicks: sql`excluded.clicks`, conversions: sql`excluded.conversions`,
    conversionValue: sql`excluded.conversion_value`, landingPageViews: sql`excluded.landing_page_views`, calls: sql`excluded.calls`, currency: sql`excluded.currency`,
  }
  for (const part of chunks(values)) {
    await db.insert(adMetricsDaily).values(part).onConflictDoUpdate({ target: [adMetricsDaily.clientId, adMetricsDaily.platform, adMetricsDaily.day], set })
  }
  // "ads running" is read from the latest day
  await db.update(adMetricsDaily).set({ activeAds }).where(and(eq(adMetricsDaily.clientId, clientId), eq(adMetricsDaily.platform, platform), eq(adMetricsDaily.day, end)))
}

export async function saveRunning(clientId: string, platform: Platform, ads: RunningAd[]) {
  const data = { ads: ads.sort((a, b) => b.spend - a.spend) }
  await db.insert(adsCurrent).values({ clientId, platform, data })
    .onConflictDoUpdate({ target: [adsCurrent.clientId, adsCurrent.platform], set: { data, syncedAt: new Date() } })
}

export async function saveReport(clientId: string, month: string, source: Platform, data: ReportData) {
  await db.insert(reportMonthly).values({ clientId, month, source, data })
    .onConflictDoUpdate({ target: [reportMonthly.clientId, reportMonthly.month, reportMonthly.source], set: { data, syncedAt: new Date() } })
}
