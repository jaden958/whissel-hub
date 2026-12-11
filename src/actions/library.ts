'use server'
// The image library: uploads (team and client), tags, photo details, deliverable images and the Drive sync.
// Every action checks who's asking first: the team (requireAgency) or, for client uploads and edits, portal membership.
import { redirect } from 'next/navigation'
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { db } from '@/db'
import { clients, contentImages, contentItems, imageTags, libraryImages, libraryImageTags } from '@/db/schema'
import { requireAgency, requireUser } from '@/lib/perm'
import { withFlash } from '@/lib/flash'
import { ImageError, saveLibraryFile, sniff } from '@/lib/library'
import { saveToDrive, syncDrivePhotos, tagId } from '@/lib/driveImages'
import { googleReady } from '@/jobs/google'

type Who = { me: Awaited<ReturnType<typeof requireUser>>; team: boolean }
const fail = (why: string) => ({ ok: false as const, why })

// the team, or someone with a portal login for this client
async function access(clientId: string): Promise<Who> {
  const me = await requireUser()
  if (me.agencyRole) return { me, team: true }
  if (!me.memberships.some((m) => m.clientId === clientId)) throw new Error('You can’t change this client’s photos.')
  return { me, team: false }
}
async function photoOf(id: string) {
  const img = await db.query.libraryImages.findFirst({ where: and(eq(libraryImages.id, id), isNull(libraryImages.archivedAt)) })
  if (!img) throw new Error('That photo was deleted.')
  return img
}
// a client may only change photos they uploaded themselves
async function canEdit(id: string) {
  const img = await photoOf(id), who = await access(img.clientId)
  if (!who.team && !(img.fromClient && img.uploadedBy === who.me.id)) throw new Error('You can only change photos you added.')
  return { img, ...who }
}
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '') || null

// one photo per call, so the page can show progress and big batches don't hit the size limit
export async function uploadPhoto(clientId: string, fd: FormData) {
  try {
    const who = await access(clientId)
    const file = fd.get('file'), itemId = typeof fd.get('itemId') === 'string' ? String(fd.get('itemId')) : null
    if (!(file instanceof File) || !file.size) return fail('no file')
    if (itemId && !who.team) return fail('not allowed')
    const bytes = Buffer.from(await file.arrayBuffer())
    const saved = await saveLibraryFile(clientId, bytes)
    const name = (file.name || 'photo').replace(/[\\/]/g, '_').slice(0, 200)
    const client = await db.query.clients.findFirst({ where: eq(clients.id, clientId), columns: { driveFolderId: true } })
    // also into the client's Drive folder, when there is one; the photo is kept in the hub even if Drive says no
    let drive: Awaited<ReturnType<typeof saveToDrive>> | null = null, driveNote: string | null = null
    if (client?.driveFolderId && googleReady()) {
      try { drive = await saveToDrive(client.driveFolderId, name, bytes, `image/${sniff(bytes)}`) } catch (e) { driveNote = e instanceof Error ? e.message : String(e) }
    }
    const [img] = await db.insert(libraryImages).values({
      clientId, ...saved, originalName: name, description: clean(fd.get('note'), 500), fromClient: !who.team, uploadedBy: who.me.id, ...(drive ?? {}),
    }).returning({ id: libraryImages.id })
    if (itemId) await attach(itemId, clientId, [img.id])
    return { ok: true as const, id: img.id, driveNote }
  } catch (e) {
    return fail(e instanceof ImageError ? e.message : e instanceof Error && /Body exceeded/i.test(e.message) ? 'over 25 MB' : e instanceof Error ? e.message : 'couldn’t be saved')
  }
}

export async function updatePhoto(id: string, field: 'description' | 'altText', value: string) {
  await canEdit(id)
  await db.update(libraryImages).set({ [field]: clean(value, field === 'altText' ? 250 : 1000) }).where(eq(libraryImages.id, id))
  return { ok: true as const }
}

// deleted from the hub (kept on disk; a Drive photo stays in Drive and won't be copied in again)
export async function deletePhoto(id: string) {
  await canEdit(id)
  await db.transaction(async (tx) => {
    const uses = await tx.select({ itemId: contentImages.itemId, featured: contentImages.featured }).from(contentImages).where(eq(contentImages.imageId, id))
    await tx.delete(contentImages).where(eq(contentImages.imageId, id))
    for (const u of uses.filter((x) => x.featured)) await promoteFeatured(tx, u.itemId)
    await tx.update(libraryImages).set({ archivedAt: new Date() }).where(eq(libraryImages.id, id))
  })
  return { ok: true as const }
}

// ── tags (team only)
async function teamClientOfImages(ids: string[]) {
  await requireAgency()
  const rows = await db.select({ clientId: libraryImages.clientId }).from(libraryImages).where(inArray(libraryImages.id, ids))
  const set = new Set(rows.map((r) => r.clientId))
  if (rows.length !== ids.length || set.size !== 1) throw new Error('Those photos aren’t from one client.')
  return [...set][0]
}
async function teamTag(id: string) {
  await requireAgency()
  const t = await db.query.imageTags.findFirst({ where: eq(imageTags.id, id) })
  if (!t) throw new Error('That tag was deleted.')
  return t
}

// add or take off one tag on every photo given
export async function setTag(imageIds: string[], tag: string, on: boolean) {
  if (!imageIds.length || imageIds.length > 500) return { ok: true as const }
  const clientId = await teamClientOfImages(imageIds), t = await teamTag(tag)
  if (t.clientId !== clientId) throw new Error('That tag belongs to another client.')
  if (on) await db.insert(libraryImageTags).values(imageIds.map((imageId) => ({ imageId, tagId: tag }))).onConflictDoNothing()
  else await db.delete(libraryImageTags).where(and(eq(libraryImageTags.tagId, tag), inArray(libraryImageTags.imageId, imageIds)))
  return { ok: true as const }
}

export async function addTagToPhoto(imageId: string, name: string) {
  const clientId = await teamClientOfImages([imageId])
  if (!clean(name, 60)) return { ok: true as const }
  await db.insert(libraryImageTags).values({ imageId, tagId: await tagId(db, clientId, name) }).onConflictDoNothing()
  return { ok: true as const }
}

// several at once: one per line, or separated by commas
export async function addTags(clientId: string, text: string) {
  await requireAgency()
  const names = [...new Set(text.split(/[\n,]/).map((s) => s.replace(/\s+/g, ' ').trim().slice(0, 60)).filter(Boolean))].slice(0, 100)
  for (const n of names) await tagId(db, clientId, n)
  return { ok: true as const, added: names.length }
}

export async function renameTag(id: string, name: string) {
  const t = await teamTag(id), n = clean(name, 60)
  if (!n) return fail('A tag needs a name.')
  const clash = await db.select({ id: imageTags.id }).from(imageTags).where(and(eq(imageTags.clientId, t.clientId), sql`lower(${imageTags.name}) = lower(${n})`))
  if (clash.some((c) => c.id !== id)) return fail(`There’s already a tag called “${n}”. Merge them instead.`)
  await db.update(imageTags).set({ name: n }).where(eq(imageTags.id, id))
  return { ok: true as const }
}

// the photos keep everything else; only the tags go
export async function deleteTags(ids: string[]) {
  await requireAgency()
  if (ids.length) await db.delete(imageTags).where(inArray(imageTags.id, ids))
  return { ok: true as const }
}

export async function mergeTags(ids: string[], into: string) {
  const target = await teamTag(into)
  const from = ids.filter((i) => i !== into)
  if (!from.length) return { ok: true as const }
  const tags = await db.select({ id: imageTags.id, clientId: imageTags.clientId }).from(imageTags).where(inArray(imageTags.id, from))
  if (tags.some((t) => t.clientId !== target.clientId)) throw new Error('Those tags belong to another client.')
  await db.transaction(async (tx) => {
    await tx.execute(sql`insert into library_image_tags (image_id, tag_id) select distinct image_id, ${into}::uuid from library_image_tags where tag_id in ${from} on conflict do nothing`)
    await tx.delete(imageTags).where(inArray(imageTags.id, from))
  })
  return { ok: true as const }
}

// ── the "Sync from Drive" button
export async function syncDriveAction(clientId: string, back: string) {
  await requireAgency()
  const to = /^\/(seo|marketing)\/clients\/[\w-]+\/images$/.test(back) ? back : '/'
  let msg: string, key: 'ok' | 'err' = 'ok'
  try {
    const r = await syncDrivePhotos(db, clientId)
    msg = r.added ? `${r.added} photo${r.added === 1 ? '' : 's'} added from Drive` : 'No new photos in Drive'
    if (r.skipped) msg += `, ${r.skipped} more next time`
    if (r.failed.length) { msg += `. ${r.failed.length} couldn’t be copied: ${r.failed[0]}`; key = 'err' }
  } catch (e) { msg = `Couldn’t sync from Drive: ${e instanceof Error ? e.message : e}`; key = 'err' }
  redirect(withFlash(to, key, msg))
}

// ── a deliverable's images (team only)
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
async function promoteFeatured(tx: Tx | typeof db, itemId: string) {
  const [first] = await tx.select({ id: contentImages.id }).from(contentImages).where(eq(contentImages.itemId, itemId)).orderBy(asc(contentImages.sort), asc(contentImages.createdAt)).limit(1)
  if (first) await tx.update(contentImages).set({ featured: true }).where(eq(contentImages.id, first.id))
}
async function teamItem(itemId: string) {
  await requireAgency()
  const it = await db.query.contentItems.findFirst({ where: eq(contentItems.id, itemId), columns: { id: true, clientId: true } })
  if (!it) throw new Error('That deliverable was deleted.')
  return it
}
async function attach(itemId: string, clientId: string, imageIds: string[]) {
  const ok = await db.select({ id: libraryImages.id }).from(libraryImages).where(and(inArray(libraryImages.id, imageIds), eq(libraryImages.clientId, clientId), isNull(libraryImages.archivedAt)))
  if (!ok.length) return
  const existing = await db.select({ imageId: contentImages.imageId, featured: contentImages.featured, sort: contentImages.sort }).from(contentImages).where(eq(contentImages.itemId, itemId))
  let sort = Math.max(0, ...existing.map((e) => e.sort)), featured = existing.some((e) => e.featured)
  const fresh = imageIds.filter((id) => ok.some((o) => o.id === id) && !existing.some((e) => e.imageId === id))
  for (const imageId of fresh) {
    const img = await db.query.libraryImages.findFirst({ where: eq(libraryImages.id, imageId), columns: { altText: true } })
    // the first image added becomes the featured one
    await db.insert(contentImages).values({ itemId, imageId, altText: img?.altText ?? null, featured: !featured, sort: ++sort }).onConflictDoNothing()
    featured = true
  }
}

export async function attachImages(itemId: string, imageIds: string[]) {
  const it = await teamItem(itemId)
  await attach(itemId, it.clientId, imageIds.slice(0, 100))
  return { ok: true as const }
}

async function teamUse(id: string) {
  await requireAgency()
  const u = await db.query.contentImages.findFirst({ where: eq(contentImages.id, id) })
  if (!u) throw new Error('That image was already removed.')
  return u
}
export async function setUseAlt(id: string, alt: string) {
  const u = await teamUse(id), a = clean(alt, 250)
  await db.update(contentImages).set({ altText: a }).where(eq(contentImages.id, id))
  // the library keeps the first alt text written, as a starting point for the next use
  if (a) await db.update(libraryImages).set({ altText: a }).where(and(eq(libraryImages.id, u.imageId), isNull(libraryImages.altText)))
  return { ok: true as const }
}
export async function makeFeatured(id: string) {
  const u = await teamUse(id)
  await db.transaction(async (tx) => {
    await tx.update(contentImages).set({ featured: false }).where(eq(contentImages.itemId, u.itemId))
    await tx.update(contentImages).set({ featured: true }).where(eq(contentImages.id, id))
  })
  return { ok: true as const }
}
export async function removeUse(id: string) {
  const u = await teamUse(id)
  await db.transaction(async (tx) => {
    await tx.delete(contentImages).where(eq(contentImages.id, id))
    if (u.featured) await promoteFeatured(tx, u.itemId)
  })
  return { ok: true as const }
}

// the library for the deliverable's "Choose from library" picker
export async function pickerLibrary(itemId: string) {
  const it = await teamItem(itemId), me = await requireAgency()
  const { loadLibrary } = await import('@/lib/libraryData')
  return loadLibrary(it.clientId, { team: true, meId: me.id })
}
