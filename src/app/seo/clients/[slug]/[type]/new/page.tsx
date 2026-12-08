import Link from 'next/link'
import { notFound } from 'next/navigation'
import { seoClient } from '@/lib/seoData'
import { PATH_KIND, seoTypes, addMonths, thisMonth } from '@/lib/seo'
import { ItemFields } from '@/components/ItemFields'
import { Submit } from '@/components/Buttons'
import { createItem } from '../../../../actions'

export default async function NewItem({ params }: { params: Promise<{ slug: string; type: string }> }) {
  const { slug, type } = await params
  const kind = PATH_KIND[type], client = await seoClient(slug)
  const t = seoTypes(client).find((x) => x.kind === kind)
  if (!kind || !t) notFound()
  return (
    <div className="max-w-3xl">
      <h2 className="mb-4 text-[32px]">Add {t.one}</h2>
      <form action={createItem.bind(null, client.id, kind)} className="panel grid gap-4">
        <ItemFields kind={kind} i={{ period: addMonths(thisMonth(), 1) }} />
        <div className="flex gap-2"><Submit>Add {t.one}</Submit><Link href={`/seo/clients/${slug}/${type}`} className="btn">Cancel</Link></div>
      </form>
    </div>
  )
}
