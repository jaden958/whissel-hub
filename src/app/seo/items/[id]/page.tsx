import { ItemPage, type ItemSP } from '@/views/ItemPage'

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<ItemSP> }) {
  return <ItemPage id={(await params).id} sp={await searchParams} />
}
