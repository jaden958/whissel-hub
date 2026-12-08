'use server'
// Every change the SEO Hub makes. Each action checks who is signed in first.
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { and, asc, eq, inArray, isNull, max, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/db'
import { clients, contentItems, comments, tasks, strategySections, strategyRevisions, strategyComments } from '@/db/schema'
import { requireAgency } from '@/lib/perm'
import { SEO_KINDS, cleanUrl } from '@/lib/format'
import { KIND_PATH, PLAN_OPEN, normKw, parsePlanLines, personName, seoTypes, spreadDays, toPeriod } from '@/lib/seo'
import { WorkflowError, moveItem, qaReview, finalReview, clientDecision, undoLast } from '@/lib/workflow'

const go = (path: string, key: 'ok' | 'err', msg: string): never => { revalidatePath('/seo', 'layout'); redirect(`${path}${path.includes('?') ? '&' : '?'}${key}=${encodeURIComponent(msg)}`) }
const done = (path: string, msg: string) => go(path, 'ok', msg)
const fail = (path: string, msg: string) => go(path, 'err', msg)
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim()
const orNull = (v: string) => (v === '' ? null : v)
const isId = (v: string) => z.uuid().safeParse(v).success
const itemPath = (id: string) => `/seo/items/${id}`

// run a workflow step; a rule it breaks comes back as a message on the page
async function step<T>(back: string, fn: () => Promise<T>): Promise<T> {
  try { return await fn() } catch (e) { if (e instanceof WorkflowError) return fail(back, e.message); throw e }
}

// ───────────────────────────── adding and editing deliverables
function readFields(fd: FormData, kind: string) {
  const live = str(fd, 'liveUrl')
  const o = {
    keyword: orNull(str(fd, 'keyword')), title: orNull(str(fd, 'title')), category: orNull(str(fd, 'category')), period: toPeriod(str(fd, 'period')),
    body: orNull(str(fd, 'body')), cta: orNull(str(fd, 'cta')),
    slot: str(fd, 'slot') ? Math.max(1, Math.min(9, parseInt(str(fd, 'slot')) || 1)) : null,
    linkedUrl: cleanUrl(str(fd, 'linkedUrl')), liveUrl: live.includes('\n') ? live : cleanUrl(live),
    refreshStatus: orNull(str(fd, 'refreshStatus')),
    indexStatus: ['unknown', 'pending', 'indexed', 'not_indexed', 'quota_exceeded'].includes(str(fd, 'indexStatus')) ? str(fd, 'indexStatus') : 'unknown',
    content: fd.has('content') ? String(fd.get('content') ?? '').replace(/\s+$/, '') || null : undefined,
    metaTitle: fd.has('metaTitle') ? orNull(str(fd, 'metaTitle')) : undefined,
    metaDescription: fd.has('metaDescription') ? orNull(str(fd, 'metaDescription')) : undefined,
    urlSlug: fd.has('urlSlug') ? orNull(str(fd, 'urlSlug').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')) : undefined,
  }
  if (kind === 'gbp') { o.keyword = null; o.title = null }
  return o
}

export async function createItem(clientId: string, kind: string, fd: FormData) {
  const me = await requireAgency()
  const c = await db.query.clients.findFirst({ where: eq(clients.id, clientId) })
  if (!c || !SEO_KINDS.includes(kind)) return fail('/seo', 'That client or type doesn’t exist.')
  const back = `/seo/clients/${c.slug}/${KIND_PATH[kind]}`
  const f = readFields(fd, kind)
  if (kind !== 'gbp' && !f.keyword && !f.title) return fail(`${back}/new`, 'Give it a keyword or a title.')
  const [it] = await db.insert(contentItems).values({ ...f, clientId, kind, createdBy: me.id }).returning({ id: contentItems.id })
  return done(itemPath(it.id), 'Added')
}

export async function updateItem(id: string, fd: FormData) {
  await requireAgency()
  const it = await db.query.contentItems.findFirst({ where: eq(contentItems.id, id) })
  if (!it) return fail('/seo', 'That deliverable no longer exists.')
  await db.update(contentItems).set({ ...readFields(fd, it.kind), updatedAt: new Date() }).where(eq(contentItems.id, id))
  return done(itemPath(id), 'Saved')
}

export async function deleteItem(id: string) {
  await requireAgency()
  const [it] = await db.select({ kind: contentItems.kind, slug: clients.slug, status: contentItems.status }).from(contentItems).innerJoin(clients, eq(clients.id, contentItems.clientId)).where(eq(contentItems.id, id))
  if (!it) return fail('/seo', 'That deliverable no longer exists.')
  if (!PLAN_OPEN.includes(it.status)) return fail(itemPath(id), 'Only deliverables that haven’t reached QA can be deleted.')
  await db.delete(contentItems).where(eq(contentItems.id, id))
  return done(`/seo/clients/${it.slug}/${KIND_PATH[it.kind]}`, 'Deleted')
}

export async function addComment(id: string, fd: FormData) {
  const me = await requireAgency()
  const body = str(fd, 'body').slice(0, 5000)
  const it = await db.query.contentItems.findFirst({ where: eq(contentItems.id, id), columns: { clientId: true } })
  if (!it) return fail('/seo', 'That deliverable no longer exists.')
  if (!body) return fail(itemPath(id), 'Write a comment first.')
  await db.insert(comments).values({ itemId: id, clientId: it.clientId, userId: me.id, author: personName(me), body, internal: fd.get('internal') === 'on' })
  return done(itemPath(id), fd.get('internal') === 'on' ? 'Comment added (team only)' : 'Comment added: the client can see it')
}

// ───────────────────────────── moving through QA
export async function moveAction(id: string, to: string) {
  const me = await requireAgency()
  await step(itemPath(id), () => moveItem(me, id, to))
  return done(itemPath(id), 'Updated')
}

// a QA "session": after a decision, open the next item waiting at the same stage (same client and month filters)
async function nextInQueue(status: string, c: string, m: string, after: string) {
  const rows = await db.select({ id: contentItems.id }).from(contentItems).innerJoin(clients, eq(clients.id, contentItems.clientId))
    .where(and(eq(contentItems.status, status), inArray(contentItems.kind, SEO_KINDS), c ? eq(clients.slug, c) : undefined, toPeriod(m) ? eq(contentItems.period, toPeriod(m)!) : undefined))
    .orderBy(clients.name, contentItems.period, sql`${contentItems.publishDate} nulls last`, contentItems.slot, contentItems.updatedAt)
  return rows.find((r) => r.id !== after)?.id ?? null
}
function runBack(fd: FormData, id: string) {
  const run = str(fd, 'run')
  return run ? `${itemPath(id)}?run=${run}&c=${encodeURIComponent(str(fd, 'c'))}&m=${encodeURIComponent(str(fd, 'm'))}` : itemPath(id)
}
async function afterReview(fd: FormData, id: string, status: string, msg: string): Promise<never> {
  const run = str(fd, 'run')
  if (!run) return done(itemPath(id), msg)
  const next = await nextInQueue(status, str(fd, 'c'), str(fd, 'm'), id)
  if (!next) return done(`/seo/qa?stage=${run}${str(fd, 'c') ? `&c=${str(fd, 'c')}` : ''}${str(fd, 'm') ? `&m=${str(fd, 'm')}` : ''}`, `${msg}. That was the last one waiting.`)
  return done(`${itemPath(next)}?run=${run}&c=${encodeURIComponent(str(fd, 'c'))}&m=${encodeURIComponent(str(fd, 'm'))}`, msg)
}

export async function qaAction(id: string, fd: FormData) {
  const me = await requireAgency()
  const passed = fd.get('decision') === 'pass'
  await step(runBack(fd, id), () => qaReview(me, id, passed, fd.getAll('tick').map(Number), str(fd, 'comment')))
  return afterReview(fd, id, 'internal_qa', passed ? 'Passed to Jaden' : 'Sent back to the writer')
}

export async function finalAction(id: string, fd: FormData) {
  const me = await requireAgency()
  const passed = fd.get('decision') === 'pass'
  const it = await step(runBack(fd, id), () => finalReview(me, id, passed, str(fd, 'comment')))
  return afterReview(fd, id, 'final_qa', !passed ? 'Sent back to the writer' : it.status === 'approved' ? 'Approved' : 'Sent to the client')
}

export async function recordClientDecision(id: string, fd: FormData) {
  const me = await requireAgency()
  const d = fd.get('decision') === 'approved' ? 'approved' : 'changes_requested'
  await step(itemPath(id), () => clientDecision(me, id, d, str(fd, 'comment')))
  return done(itemPath(id), d === 'approved' ? 'Approval recorded' : 'Change request recorded')
}

export async function undoAction(id: string) {
  const me = await requireAgency()
  await step(itemPath(id), () => undoLast(me, id))
  return done(itemPath(id), 'Undone')
}

// ───────────────────────────── planning a month
export async function planMonth(clientId: string, fd: FormData) {
  const me = await requireAgency()
  const c = await db.query.clients.findFirst({ where: eq(clients.id, clientId) })
  const m = toPeriod(str(fd, 'month'))
  if (!c || !m) return fail('/seo', 'Pick a client and month.')
  const back = `/seo/clients/${c.slug}/plan?m=${m.slice(0, 7)}`
  const used = new Set((await db.select({ k: contentItems.keyword }).from(contentItems).where(eq(contentItems.clientId, clientId))).map((r) => normKw(r.k)).filter(Boolean))
  const rows: (typeof contentItems.$inferInsert)[] = []
  let skipped = 0
  for (const t of seoTypes(c)) {
    const lines = parsePlanLines(String(fd.get(`plan_${t.kind}`) ?? ''))
    let slot = t.kind === 'gbp' ? ((await db.select({ s: max(contentItems.slot) }).from(contentItems).where(and(eq(contentItems.clientId, clientId), eq(contentItems.kind, 'gbp'), eq(contentItems.period, m))))[0]?.s ?? 0) : 0
    for (const l of lines) {
      if (t.kind !== 'gbp' && used.has(normKw(l.keyword))) { skipped++; continue }
      used.add(normKw(l.keyword))
      rows.push(t.kind === 'gbp'
        ? { clientId, kind: 'gbp', period: m, slot: ++slot, body: l.title ? `${l.keyword}\n\n${l.title}` : l.keyword, createdBy: me.id }
        : { clientId, kind: t.kind, period: m, keyword: l.keyword, title: l.title, createdBy: me.id })
    }
  }
  const carry = fd.getAll('carry').map(String).filter(isId)
  if (!rows.length && !carry.length) return fail(back, skipped ? 'Every keyword was already used.' : 'Nothing to add yet.')
  const ids: string[] = []
  await db.transaction(async (tx) => {
    if (rows.length) ids.push(...(await tx.insert(contentItems).values(rows).returning({ id: contentItems.id })).map((r) => r.id))
    if (carry.length) {
      const moved = await tx.update(contentItems).set({ period: m, publishDate: null, updatedAt: new Date() })
        .where(and(eq(contentItems.clientId, clientId), inArray(contentItems.id, carry), inArray(contentItems.status, PLAN_OPEN))).returning({ id: contentItems.id })
      ids.push(...moved.map((r) => r.id))
    }
    if (fd.get('spread') === 'on' && ids.length) { const days = spreadDays(m, ids.length); for (const [n, id] of ids.entries()) await tx.update(contentItems).set({ publishDate: days[n] }).where(eq(contentItems.id, id)) }
  })
  return done(`/seo/clients/${c.slug}/deliverables?m=${m.slice(0, 7)}`, `${rows.length} added${carry.length ? `, ${carry.length} moved in` : ''}${skipped ? ` · ${skipped} already used, skipped` : ''}`)
}

// spread items without a date across a month's weekdays
export async function spreadAction(ids: string[], month: string, back: string) {
  await requireAgency()
  const m = toPeriod(month), list = ids.filter(isId)
  if (!m || !list.length) return fail(back, 'Nothing to spread.')
  const days = spreadDays(m, list.length)
  for (const [n, id] of list.entries()) await db.update(contentItems).set({ publishDate: days[n], updatedAt: new Date() }).where(and(eq(contentItems.id, id), isNull(contentItems.publishDate)))
  return done(back, `${list.length} dated across the month`)
}

// a publish date from the Publishing page (approved items only: scheduled ones are already in WordPress)
export async function setPublishDate(id: string, back: string, fd: FormData) {
  await requireAgency()
  const d = str(fd, 'date')
  if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) return fail(back, 'That isn’t a date.')
  const r = await db.update(contentItems).set({ publishDate: d || null, updatedAt: new Date() }).where(and(eq(contentItems.id, id), eq(contentItems.status, 'approved'))).returning({ id: contentItems.id })
  if (!r.length) return fail(back, 'Couldn’t change it: it may already be scheduled in WordPress.')
  return done(back, d ? 'Date set' : 'Date removed')
}

// ───────────────────────────── tasks
function readTask(fd: FormData) {
  const client = str(fd, 'clientId'), who = str(fd, 'assigneeId'), item = str(fd, 'itemId'), due = str(fd, 'due')
  return { title: str(fd, 'title').slice(0, 200), notes: orNull(str(fd, 'notes')), clientId: isId(client) ? client : null, assigneeId: who || null, itemId: isId(item) ? item : null, due: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null }
}
export async function createTask(back: string, fd: FormData) {
  const me = await requireAgency()
  const t = readTask(fd)
  if (!t.title) return fail(back, 'Give the task a name.')
  await db.insert(tasks).values({ ...t, createdBy: me.id })
  return done(back.replace(/[?&]new=1/, ''), 'Task added')
}
export async function updateTask(id: string, fd: FormData) {
  await requireAgency()
  const t = readTask(fd), status = (['todo', 'doing', 'done'] as const).find((s) => s === str(fd, 'status')) ?? 'todo'
  if (!t.title) return fail(`/seo/tasks/${id}`, 'Give the task a name.')
  const [was] = await db.select({ status: tasks.status }).from(tasks).where(eq(tasks.id, id))
  await db.update(tasks).set({ ...t, status, updatedAt: new Date(), ...(status !== was?.status ? { doneAt: status === 'done' ? new Date() : null } : {}) }).where(eq(tasks.id, id))
  return done(`/seo/tasks/${id}`, 'Task saved')
}
export async function moveTask(id: string, status: 'todo' | 'doing' | 'done', back: string) {
  await requireAgency()
  await db.update(tasks).set({ status, updatedAt: new Date(), doneAt: status === 'done' ? new Date() : null }).where(eq(tasks.id, id))
  return done(back, status === 'done' ? 'Done ✓' : 'Moved')
}
export async function deleteTask(id: string) {
  await requireAgency()
  await db.delete(tasks).where(eq(tasks.id, id))
  return done('/seo/tasks', 'Task deleted')
}

// ───────────────────────────── strategy
const stratPath = async (clientId: string) => `/seo/clients/${(await db.query.clients.findFirst({ where: eq(clients.id, clientId), columns: { slug: true } }))?.slug}/strategy`

export async function addSection(clientId: string) {
  const me = await requireAgency()
  const [{ p }] = await db.select({ p: max(strategySections.position) }).from(strategySections).where(eq(strategySections.clientId, clientId))
  const [s] = await db.insert(strategySections).values({ clientId, position: (p ?? -1) + 1, title: 'New section', updatedBy: me.id }).returning({ id: strategySections.id })
  return done(`${await stratPath(clientId)}?edit=${s.id}#s-${s.id}`, 'Section added')
}
export async function saveSection(id: string, fd: FormData) {
  const me = await requireAgency()
  const s = await db.query.strategySections.findFirst({ where: eq(strategySections.id, id) })
  if (!s) return fail('/seo', 'That section no longer exists.')
  const back = await stratPath(s.clientId), title = str(fd, 'title').slice(0, 200), body = String(fd.get('body') ?? '').slice(0, 200000)
  if (!title) return fail(`${back}?edit=${id}`, 'Give the section a title.')
  await db.transaction(async (tx) => {
    if (s.title !== title || s.body !== body) await tx.insert(strategyRevisions).values({ sectionId: id, title: s.title, body: s.body, savedBy: s.updatedBy })
    await tx.update(strategySections).set({ title, body, clientVisible: fd.get('clientVisible') === 'on', updatedAt: new Date(), updatedBy: me.id }).where(eq(strategySections.id, id))
  })
  return done(`${back}#s-${id}`, 'Section saved')
}
export async function moveSection(id: string, dir: -1 | 1) {
  await requireAgency()
  const s = await db.query.strategySections.findFirst({ where: eq(strategySections.id, id) })
  if (!s) return fail('/seo', 'That section no longer exists.')
  const all = await db.select({ id: strategySections.id }).from(strategySections).where(eq(strategySections.clientId, s.clientId)).orderBy(asc(strategySections.position))
  const at = all.findIndex((x) => x.id === id), to = at + dir
  if (to >= 0 && to < all.length) { [all[at], all[to]] = [all[to], all[at]]; for (const [n, x] of all.entries()) await db.update(strategySections).set({ position: n }).where(eq(strategySections.id, x.id)) }
  return done(`${await stratPath(s.clientId)}#s-${id}`, 'Moved')
}
export async function deleteSection(id: string) {
  await requireAgency()
  const s = await db.query.strategySections.findFirst({ where: eq(strategySections.id, id) })
  if (!s) return fail('/seo', 'That section no longer exists.')
  await db.delete(strategySections).where(eq(strategySections.id, id))
  return done(await stratPath(s.clientId), 'Section deleted')
}
export async function addStrategyComment(sectionId: string, fd: FormData) {
  const me = await requireAgency()
  const s = await db.query.strategySections.findFirst({ where: eq(strategySections.id, sectionId) })
  const body = str(fd, 'body').slice(0, 5000)
  if (!s) return fail('/seo', 'That section no longer exists.')
  if (!body) return fail(await stratPath(s.clientId), 'Write a comment first.')
  await db.insert(strategyComments).values({ sectionId, clientId: s.clientId, authorId: me.id, authorName: personName(me), fromTeam: true, body })
  return done(`${await stratPath(s.clientId)}#s-${sectionId}`, 'Comment added')
}
export async function resolveStrategyComment(id: string, resolve: boolean) {
  const me = await requireAgency()
  const [n] = await db.update(strategyComments).set(resolve ? { resolvedAt: new Date(), resolvedBy: me.id } : { resolvedAt: null, resolvedBy: null }).where(eq(strategyComments.id, id)).returning()
  if (!n) return fail('/seo', 'That comment no longer exists.')
  return done(`${await stratPath(n.clientId)}#s-${n.sectionId}`, resolve ? 'Resolved' : 'Reopened')
}
