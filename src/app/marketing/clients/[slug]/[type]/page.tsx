import { TypeList } from '@/views/TypeList'

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string; type: string }>; searchParams: Promise<{ q?: string; m?: string; s?: string }> }) {
  const { slug, type } = await params
  return <TypeList hub="marketing" slug={slug} type={type} sp={await searchParams} />
}
