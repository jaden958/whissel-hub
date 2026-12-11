import { portalPage } from '@/lib/portal'
import { loadLibrary } from '@/lib/libraryData'
import { ImageLibrary } from '@/components/library/ImageLibrary'

// the client's photo library: they can add photos, see the library, and change or delete only their own uploads
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await portalPage(slug)
  if (ctx.locked) return null
  const data = await loadLibrary(ctx.client.id, { team: false, meId: ctx.me.id })
  return (
    <>
      <h1 className="mb-2">Images</h1>
      <p className="sm mb-5">Add photos of your team, space and work for us to use on your pages and posts. Drag them onto this page or use “+ Add photos”.</p>
      <ImageLibrary data={{ ...data, photos: data.photos.map((p) => ({ ...p, mine: ctx.team || p.mine })) }} team={false} />
    </>
  )
}
