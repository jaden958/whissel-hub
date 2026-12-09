import { RunningAdsView } from '@/views/RunningAds'

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ p?: string; sort?: string }> }) {
  const { slug } = await params
  return <RunningAdsView slug={slug} sp={await searchParams} base={`/marketing/clients/${slug}/running`} />
}
