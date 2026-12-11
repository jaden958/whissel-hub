// A client's Google Drive photo folder (Settings → "Google Drive photo folder") and the image library:
// syncDrivePhotos copies new photos into the library (subfolder names become tags) and never changes anything in Drive;
// saveToDrive puts a new hub upload into the folder too. Used by the "Sync from Drive" button and the nightly job,
// so it takes the database as an argument and needs nothing from Next.js.
import { and, eq, isNotNull, sql } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import * as schema from '../db/schema'
import { clients, imageTags, libraryImages, libraryImageTags } from '../db/schema'
import { googleReady, googleToken } from '../jobs/google'
import { ImageError, MAX_BYTES, saveLibraryFile } from './library'

type Db = PostgresJsDatabase<typeof schema>
const API = 'https://www.googleapis.com/drive/v3'
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive'
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
const PER_RUN = 300 // photos copied per sync, so one big folder can't run for hours

export const driveFolderUrl = (id: string) => `https://drive.google.com/drive/folders/${id}`

async function drive<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = await googleToken(DRIVE_SCOPE)
  const r = await fetch(url, { ...init, headers: { ...init.headers, authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(120_000) })
  if (!r.ok) {
    const text = await r.text()
    let msg = text
    try { msg = JSON.parse(text).error?.message ?? text } catch { /* not JSON */ }
    if (r.status === 403 && /scope|insufficient/i.test(msg)) throw new Error('the Google sign-in has no Drive access yet: run `pnpm google:token --save` again')
    if (r.status === 404) throw new Error('the Drive folder wasn’t found, or the Google account can’t open it')
    throw new Error(`Drive said ${r.status}: ${String(msg).replace(/\s+/g, ' ').slice(0, 200)}`)
  }
  return (init.method === 'POST' || url.includes('alt=media') ? r : r.json()) as T
}

type DriveFile = { id: string; name: string; mimeType: string; size?: string; webViewLink?: string }

// every photo under the folder, with the names of the subfolders it sits in
async function listPhotos(folderId: string) {
  const out: (DriveFile & { folders: string[] })[] = []
  const walk = async (id: string, folders: string[], depth: number) => {
    let pageToken: string | undefined
    do {
      const q = new URLSearchParams({ q: `'${id}' in parents and trashed = false`, fields: 'nextPageToken,files(id,name,mimeType,size,webViewLink)', pageSize: '1000', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true', ...(pageToken ? { pageToken } : {}) })
      const page = await drive<{ files: DriveFile[]; nextPageToken?: string }>(`${API}/files?${q}`)
      for (const f of page.files) {
        if (f.mimeType === 'application/vnd.google-apps.folder') { if (depth < 5) await walk(f.id, [...folders, f.name.trim()], depth + 1) }
        else if (PHOTO_TYPES.includes(f.mimeType)) out.push({ ...f, folders })
      }
      pageToken = page.nextPageToken
    } while (pageToken)
  }
  await walk(folderId, [], 0)
  return out
}

// a tag by name for this client, made if it doesn't exist yet (names match without caring about case)
export async function tagId(db: Db, clientId: string, name: string) {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, 60)
  const have = await db.select({ id: imageTags.id }).from(imageTags).where(and(eq(imageTags.clientId, clientId), sql`lower(${imageTags.name}) = lower(${clean})`))
  if (have[0]) return have[0].id
  const [{ n }] = await db.select({ n: sql<number>`coalesce(max(${imageTags.sort}), 0) + 1` }).from(imageTags).where(eq(imageTags.clientId, clientId))
  const [row] = await db.insert(imageTags).values({ clientId, name: clean, sort: n }).onConflictDoNothing().returning({ id: imageTags.id })
  return row?.id ?? (await db.select({ id: imageTags.id }).from(imageTags).where(and(eq(imageTags.clientId, clientId), sql`lower(${imageTags.name}) = lower(${clean})`)))[0].id
}

export type DriveSyncResult = { added: number; skipped: number; failed: string[] }

export async function syncDrivePhotos(db: Db, clientId: string): Promise<DriveSyncResult> {
  const client = await db.query.clients.findFirst({ where: eq(clients.id, clientId) })
  if (!client?.driveFolderId) throw new Error('No Google Drive photo folder is set in the client’s Settings')
  if (!googleReady()) throw new Error('The Google sign-in isn’t set up on the server yet')
  const res: DriveSyncResult = { added: 0, skipped: 0, failed: [] }
  try {
    const photos = await listPhotos(client.driveFolderId)
    // photos already brought in, including ones removed from the hub, so a removed photo doesn't come back
    const have = new Set((await db.select({ id: libraryImages.driveFileId }).from(libraryImages).where(and(eq(libraryImages.clientId, clientId), isNotNull(libraryImages.driveFileId)))).map((r) => r.id))
    for (const f of photos) {
      if (have.has(f.id)) continue
      if (res.added >= PER_RUN) { res.skipped++; continue }
      if (Number(f.size ?? 0) > MAX_BYTES) { res.failed.push(`${f.name}: over 25 MB`); continue }
      try {
        const r = await drive<Response>(`${API}/files/${f.id}?alt=media&supportsAllDrives=true`)
        const saved = await saveLibraryFile(clientId, Buffer.from(await r.arrayBuffer()))
        const [img] = await db.insert(libraryImages).values({ clientId, ...saved, originalName: f.name, driveFileId: f.id, driveName: f.name, driveUrl: f.webViewLink ?? `https://drive.google.com/file/d/${f.id}/view` })
          .onConflictDoNothing().returning({ id: libraryImages.id })
        if (!img) continue
        for (const folder of f.folders) if (folder) await db.insert(libraryImageTags).values({ imageId: img.id, tagId: await tagId(db, clientId, folder) }).onConflictDoNothing()
        res.added++
      } catch (e) { res.failed.push(`${f.name}: ${e instanceof ImageError ? e.message : e instanceof Error ? e.message : String(e)}`) }
    }
    await db.update(clients).set({ photosSyncedAt: new Date(), photosSyncError: res.failed.length ? `${res.failed.length} photo${res.failed.length === 1 ? '' : 's'} couldn’t be copied: ${res.failed[0]}` : null }).where(eq(clients.id, clientId))
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e)
    await db.update(clients).set({ photosSyncedAt: new Date(), photosSyncError: why }).where(eq(clients.id, clientId))
    throw e
  }
  return res
}

// put a new hub upload into the client's Drive folder too; returns where it went
export async function saveToDrive(folderId: string, name: string, bytes: Buffer, mime: string) {
  const boundary = `whissel${Date.now()}`
  const meta = JSON.stringify({ name, parents: [folderId] })
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\ncontent-type: ${mime}\r\n\r\n`),
    bytes, Buffer.from(`\r\n--${boundary}--`),
  ])
  const r = await drive<Response>('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink',
    { method: 'POST', headers: { 'content-type': `multipart/related; boundary=${boundary}` }, body: new Uint8Array(body) })
  const f = (await r.json()) as DriveFile
  return { driveFileId: f.id, driveName: f.name, driveUrl: f.webViewLink ?? `https://drive.google.com/file/d/${f.id}/view` }
}
