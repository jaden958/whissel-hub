import { NewItem } from '@/views/NewItem'

export default async function Page({ params }: { params: Promise<{ slug: string; type: string }> }) {
  const { slug, type } = await params
  return <NewItem hub="marketing" slug={slug} type={type} />
}
