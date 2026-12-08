import { PublishingView } from '@/views/Publishing'

export default async function Page({ searchParams }: { searchParams: Promise<{ k?: string; c?: string }> }) {
  return <PublishingView hub="seo" sp={await searchParams} />
}
