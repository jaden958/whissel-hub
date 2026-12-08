import { Plan } from '@/views/Plan'

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ m?: string }> }) {
  return <Plan hub="seo" slug={(await params).slug} month={(await searchParams).m} />
}
