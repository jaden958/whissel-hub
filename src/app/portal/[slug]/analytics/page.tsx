import { portalPage } from '@/lib/portal'
import { AnalyticsView } from '@/views/Analytics'

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ p?: string }> }) {
  const { slug } = await params
  const ctx = await portalPage(slug, (c) => c.seo)
  if (ctx.locked) return null
  return <><h1 className="mb-5">Analytics</h1><AnalyticsView slug={slug} sp={await searchParams} portal /></>
}
