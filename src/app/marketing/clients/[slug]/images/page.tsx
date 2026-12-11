import { ImagesTab } from '@/views/ImagesTab'

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <ImagesTab slug={(await params).slug} hub="marketing" />
}
