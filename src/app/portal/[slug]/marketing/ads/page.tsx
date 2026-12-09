import { portalPage } from '@/lib/portal'
import { RunningAdsView } from '@/views/RunningAds'
import { MarketingNav } from '../MarketingNav'

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ p?: string; sort?: string }> }) {
  const { slug } = await params
  const ctx = await portalPage(slug, (c) => c.client.reportInPortal)
  if (ctx.locked) return null
  const base = `/portal/${slug}/marketing`
  return <><h1 className="mb-5">Marketing</h1><MarketingNav base={base} report leads={ctx.client.leadsInPortal} /><RunningAdsView slug={slug} sp={await searchParams} base={`${base}/ads`} /></>
}
