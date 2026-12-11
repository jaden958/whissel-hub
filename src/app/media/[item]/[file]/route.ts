// Serves a deliverable's saved images (src/lib/media.ts). The team sees all of them; a client only sees
// images of their own deliverables once those are visible in the portal (VISIBLE in src/lib/portal.ts).
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { contentItems } from '@/db/schema'
import { getMe } from '@/lib/perm'
import { VISIBLE } from '@/lib/portal'
import { IMAGE_TYPES, imageDir, isImageFile, isItemId } from '@/lib/media'

export async function GET(_req: Request, { params }: { params: Promise<{ item: string; file: string }> }) {
  const { item, file } = await params
  const none = new Response('Not found', { status: 404 })
  if (!isItemId(item) || !isImageFile(file)) return none
  const me = await getMe()
  if (!me) return new Response('Sign in first', { status: 401 })
  if (!me.agencyRole) {
    const it = await db.query.contentItems.findFirst({ where: eq(contentItems.id, item), columns: { clientId: true, status: true } })
    if (!it || !VISIBLE.includes(it.status) || !me.memberships.some((m) => m.clientId === it.clientId)) return none
  }
  const bytes = await readFile(path.join(imageDir(item), file)).catch(() => null)
  if (!bytes) return none
  return new Response(new Uint8Array(bytes), { headers: { 'content-type': IMAGE_TYPES[file.split('.').pop()!], 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' } })
}
