import { requireAgency } from '@/lib/perm'
import { seoClient } from '@/lib/seoData'
import { driveInfo, loadLibrary } from '@/lib/libraryData'
import { driveFolderUrl } from '@/lib/driveImages'
import { when } from '@/lib/seo'
import { Submit } from '@/components/Buttons'
import { ImageLibrary } from '@/components/library/ImageLibrary'
import { syncDriveAction } from '@/actions/library'

// a client's image library, the same in the SEO Hub and the Marketing Hub
export async function ImagesTab({ slug, hub }: { slug: string; hub: 'seo' | 'marketing' }) {
  const me = await requireAgency()
  const client = await seoClient(slug)
  const [data, drive] = await Promise.all([loadLibrary(client.id, { team: true, meId: me.id }), driveInfo(client.id)])
  const here = `/${hub}/clients/${slug}/images`
  return (
    <>
      {drive?.driveFolderId && (
        <div className="drive-bar mb-4">
          <p className="m-0">
            Photos are kept in {client.name}’s <a href={driveFolderUrl(drive.driveFolderId)} target="_blank" rel="noopener noreferrer" className="text-orange-soft">Google Drive folder ↗</a>.
            {' '}New photos added there show up here after the next sync{drive.photosSyncedAt ? ` (last: ${when(drive.photosSyncedAt)})` : ' (not synced yet)'}.
          </p>
          <form action={syncDriveAction.bind(null, client.id, here)}><Submit className="btn btn-sm">Sync from Drive</Submit></form>
          {drive.photosSyncError && <p className="note-bad m-0 basis-full">Last sync: {drive.photosSyncError}</p>}
        </div>
      )}
      <ImageLibrary data={data} team />
    </>
  )
}
