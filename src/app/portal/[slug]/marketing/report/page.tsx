import { portalPage } from '@/lib/portal'
import { ReportView } from '@/views/Report'
import { MarketingNav } from '../MarketingNav'

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ m?: string }> }) {
  const { slug } = await params
  const ctx = await portalPage(slug, (c) => c.client.reportInPortal)
  if (ctx.locked) return null
  const base = `/portal/${slug}/marketing`
  return <><h1 className="mb-5 print:hidden">Marketing</h1><div className="print:hidden"><MarketingNav base={base} report leads={ctx.client.leadsInPortal} /></div><ReportView slug={slug} month={(await searchParams).m} base={`${base}/report`} portal /></>
}
