// Serves the image library's files (src/lib/library.ts). The team sees every client's photos; a client login
// only its own client's. The folder itself is never public.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { getMe } from '@/lib/perm'
import { isItemId } from '@/lib/media'
import { LIBRARY_TYPES, isLibraryFile, libraryDir } from '@/lib/library'

export async function GET(_req: Request, { params }: { params: Promise<{ client: string; file: string }> }) {
  const { client, file } = await params
  const none = new Response('Not found', { status: 404 })
  if (!isItemId(client) || !isLibraryFile(file)) return none
  const me = await getMe()
  if (!me) return new Response('Sign in first', { status: 401 })
  if (!me.agencyRole && !me.memberships.some((m) => m.clientId === client)) return none
  const bytes = await readFile(path.join(libraryDir(client), file)).catch(() => null)
  if (!bytes) return none
  return new Response(new Uint8Array(bytes), { headers: { 'content-type': LIBRARY_TYPES[file.split('.').pop()!], 'cache-control': 'private, max-age=604800, immutable', 'x-content-type-options': 'nosniff' } })
}
