// The image library's files: checked by their bytes, big photos shrunk to 2000px and turned into WebP (GIFs kept as
// they are), plus a ~600px JPEG preview. Saved under UPLOADS_DIR/library/<clientId>/ and served by
// src/app/media/library/[client]/[file]/route.ts to signed-in people only. Used by the hub and by the nightly job,
// so nothing here may need Next.js.
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { uploadsDir, isItemId } from './media'

export const MAX_BYTES = 25 * 1024 * 1024
export const MAX_FILES = 50
const LONGEST = 2000, PREVIEW = 600

export const libraryDir = (clientId: string) => path.join(uploadsDir(), 'library', clientId)
export const libraryUrl = (clientId: string, file: string) => `/media/library/${clientId}/${file}`
export const isLibraryFile = (v: string) => /^[0-9a-f-]{36}(-preview)?\.(webp|gif|jpg)$/.test(v)
export const LIBRARY_TYPES: Record<string, string> = { webp: 'image/webp', gif: 'image/gif', jpg: 'image/jpeg' }

// what the bytes really are (never the name or the browser's claim). No SVG.
export function sniff(b: Buffer): 'jpeg' | 'png' | 'webp' | 'gif' | 'avif' | null {
  if (b.length < 12) return null
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg'
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  if (/^GIF8[79]a$/.test(b.toString('ascii', 0, 6))) return 'gif'
  if (b.toString('ascii', 4, 8) === 'ftyp' && /^(avif|avis)$/.test(b.toString('ascii', 8, 12))) return 'avif'
  return null
}

export class ImageError extends Error {}

export type SavedFile = { fileName: string; previewName: string; width: number | null; height: number | null; sizeBytes: number }

// check, shrink, convert and save one photo; throws ImageError with a short reason the person can read
export async function saveLibraryFile(clientId: string, input: Buffer): Promise<SavedFile> {
  if (!isItemId(clientId)) throw new ImageError('bad client')
  if (input.length > MAX_BYTES) throw new ImageError('over 25 MB')
  const kind = sniff(input)
  if (!kind) throw new ImageError('not a JPEG, PNG, WebP, GIF or AVIF photo')
  const id = randomUUID(), dir = libraryDir(clientId)
  let out: Buffer, ext: 'webp' | 'gif', width: number | null = null, height: number | null = null
  try {
    if (kind === 'gif') {
      out = input; ext = 'gif'
      const m = await sharp(input).metadata(); width = m.width ?? null; height = m.pageHeight ?? m.height ?? null
    } else {
      const r = await sharp(input, { limitInputPixels: 100_000_000 }).rotate().resize({ width: LONGEST, height: LONGEST, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 }).toBuffer({ resolveWithObject: true })
      out = r.data; ext = 'webp'; width = r.info.width; height = r.info.height
    }
  } catch { throw new ImageError('the file is damaged or can’t be read') }
  const preview = await sharp(input, { animated: false }).rotate().resize({ width: PREVIEW, height: PREVIEW, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#1a1a1a' }).jpeg({ quality: 78 }).toBuffer().catch(() => { throw new ImageError('couldn’t make a preview') })
  await mkdir(dir, { recursive: true })
  const fileName = `${id}.${ext}`, previewName = `${id}-preview.jpg`
  await writeFile(path.join(dir, fileName), out)
  await writeFile(path.join(dir, previewName), preview)
  return { fileName, previewName, width, height, sizeBytes: out.length }
}

export const fmtBytes = (n: number | null) => (n == null ? '' : n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`)
