import { AnalyticsView } from '@/views/Analytics'

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ p?: string }> }) {
  return <AnalyticsView slug={(await params).slug} sp={await searchParams} />
}
