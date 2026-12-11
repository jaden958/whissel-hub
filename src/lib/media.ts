// Images from the deliverables' Google Docs, saved on the server's disk under UPLOADS_DIR (default ./storage).
// Saved by the doc import (src/jobs/docs.ts) and served to signed-in people by src/app/media/[item]/[file]/route.ts.
// Imports nothing that only works inside Next.js, because the nightly job uses it too.
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

export const uploadsDir = () => path.resolve(process.env.UPLOADS_DIR || 'storage')
export const imageDir = (itemId: string) => path.join(uploadsDir(), 'images', itemId)
export const IMAGE_TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' }
const MAX = 15 * 1024 * 1024

export const isItemId = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
export const isImageFile = (v: string) => /^[\w.-]{1,120}\.(png|jpg|gif|webp)$/.test(v) && !v.startsWith('.')

// download one image (unless it's already saved under that name); returns the address the hub serves it at
export async function saveImage(itemId: string, name: string, url: string) {
  if (!isItemId(itemId)) throw new Error('bad deliverable id')
  if (!/^https:\/\//i.test(url)) throw new Error('only https images are downloaded')
  const base = name.replace(/[^\w.-]/g, '_').replace(/^\.+/, '').slice(0, 100) || 'image', dir = imageDir(itemId)
  const have = (await readdir(dir).catch(() => [] as string[])).find((f) => f.slice(0, f.lastIndexOf('.')) === base && isImageFile(f))
  if (have) return `/media/${itemId}/${have}`
  const r = await fetch(url, { signal: AbortSignal.timeout(60_000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; WhisselHub/1.0)' } })
  if (!r.ok) throw new Error(`image download failed (${r.status})`)
  const ext = EXT[(r.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()]
  if (!ext) throw new Error(`not a supported image type (${r.headers.get('content-type')})`)
  const bytes = Buffer.from(await r.arrayBuffer())
  if (bytes.length > MAX) throw new Error('image is over 15 MB')
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, `${base}.${ext}`), bytes)
  return `/media/${itemId}/${base}.${ext}`
}

// an image from a Google Doc (its contentUri works for about 30 minutes)
export const saveDocImage = (itemId: string, objectId: string, uri: string) => saveImage(itemId, objectId, uri)
