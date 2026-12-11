import Link from 'next/link'
import { asc, desc, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import { strategySections, strategyComments, strategyRevisions, users } from '@/db/schema'
import { seoClient } from '@/lib/seoData'
import { personName, when } from '@/lib/seo'
import { Markdown } from '@/components/Markdown'
import { Submit } from '@/components/Buttons'
import { addSection, saveSection, moveSection, deleteSection, addStrategyComment, resolveStrategyComment } from '@/actions/work'

export default async function Strategy({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ edit?: string }> }) {
  const { slug } = await params, { edit } = await searchParams
  const client = await seoClient(slug)
  const sections = await db.select().from(strategySections).where(eq(strategySections.clientId, client.id)).orderBy(asc(strategySections.position))
  const ids = sections.map((s) => s.id)
  const [notes, revs, people] = await Promise.all([
    ids.length ? db.select().from(strategyComments).where(inArray(strategyComments.sectionId, ids)).orderBy(asc(strategyComments.createdAt)) : [],
    ids.length ? db.select({ id: strategyRevisions.id, sectionId: strategyRevisions.sectionId, title: strategyRevisions.title, body: strategyRevisions.body, savedAt: strategyRevisions.savedAt, savedBy: strategyRevisions.savedBy }).from(strategyRevisions).where(inArray(strategyRevisions.sectionId, ids)).orderBy(desc(strategyRevisions.id)) : [],
    db.select({ id: users.id, name: users.name, email: users.email }).from(users),
  ])
  const who = (id: string | null) => personName(people.find((p) => p.id === id)) || 'Someone'
  const base = `/seo/clients/${slug}/strategy`
  if (!sections.length) return (
    <div className="panel py-12 text-center"><p className="mb-4 text-muted">No strategy for {client.name} yet.</p><form action={addSection.bind(null, client.id)}><Submit>Add the first section</Submit></form></div>
  )
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      <nav className="panel sticky top-4 grid gap-0.5 p-2" aria-label="Sections">
        {sections.map((s) => { const open = notes.filter((n) => n.sectionId === s.id && !n.resolvedAt).length
          return <a key={s.id} href={`#s-${s.id}`} className="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm no-underline hover:bg-panel-2"><span className={`truncate ${s.clientVisible ? '' : 'text-muted'}`}>{s.title}</span>{open > 0 && <span className="pill pill-orange px-1.5 py-0">{open}</span>}</a> })}
        <form action={addSection.bind(null, client.id)} className="mt-2 border-t border-line pt-2"><Submit className="btn btn-sm btn-ghost w-full">+ Add section</Submit></form>
      </nav>
      <div className="grid min-w-0 gap-5">
        {sections.map((s, n) => {
          const mine = notes.filter((x) => x.sectionId === s.id), open = mine.filter((x) => !x.resolvedAt), closed = mine.filter((x) => x.resolvedAt), old = revs.filter((r) => r.sectionId === s.id)
          return (
            <section key={s.id} id={`s-${s.id}`} className="panel min-w-0 scroll-mt-4">
              {edit === s.id ? (
                <form action={saveSection.bind(null, s.id)} className="grid gap-4">
                  <label>Section title<input name="title" defaultValue={s.title} required maxLength={200} /></label>
                  <label>Text <span className="sm font-normal">Markdown: ## for headings, - for lists, **bold**</span><textarea name="body" rows={16} defaultValue={s.body} className="font-mono text-[14px]" /></label>
                  <label className="chk"><input type="checkbox" name="clientVisible" defaultChecked={s.clientVisible} />The client can see this section</label>
                  <div className="flex gap-2"><Submit>Save section</Submit><Link href={`${base}#s-${s.id}`} className="btn">Cancel</Link></div>
                </form>
              ) : (
                <>
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0"><h2 className="m-0 text-orange">{s.title}</h2><p className="sm mt-1">{s.clientVisible ? 'Client can see' : 'Team only'} · Updated {when(s.updatedAt)}{s.updatedBy ? ` by ${who(s.updatedBy)}` : ''}</p></div>
                    <div className="flex gap-1">
                      {n > 0 && <form action={moveSection.bind(null, s.id, -1)}><Submit className="btn btn-sm btn-ghost">↑<span className="sr-only">Move up</span></Submit></form>}
                      {n < sections.length - 1 && <form action={moveSection.bind(null, s.id, 1)}><Submit className="btn btn-sm btn-ghost">↓<span className="sr-only">Move down</span></Submit></form>}
                      <Link href={`${base}?edit=${s.id}#s-${s.id}`} className="btn btn-sm">Edit</Link>
                    </div>
                  </div>
                  {s.body.trim() ? <Markdown text={s.body} className="article article-strategy" /> : <p className="text-muted">Nothing written yet.</p>}
                </>
              )}
              <div className="mt-5 grid gap-2 border-t border-line pt-4">
                <div className="boxh m-0">Comments{open.length ? ` (${open.length} open)` : ''}</div>
                {open.map((c) => <Comment key={c.id} c={c} clientName={client.name} />)}
                {closed.length > 0 && <details><summary className="sm cursor-pointer">{closed.length} resolved</summary><div className="mt-2 grid gap-2">{closed.map((c) => <Comment key={c.id} c={c} clientName={client.name} />)}</div></details>}
                <form action={addStrategyComment.bind(null, s.id)} className="flex gap-2"><input name="body" placeholder="Add a comment for the team or client" aria-label="Comment" required /><Submit className="btn btn-sm flex-none">Comment</Submit></form>
              </div>
              {old.length > 0 && edit !== s.id && (
                <details className="mt-4"><summary className="sm cursor-pointer">Earlier versions ({old.length})</summary>
                  <ul className="mt-2 grid gap-2">{old.slice(0, 10).map((r) => <li key={r.id}><details className="rounded-lg bg-[#1b1b1b] px-3 py-2"><summary className="cursor-pointer text-sm">{when(r.savedAt)}{r.savedBy ? ` · ${who(r.savedBy)}` : ''} · {r.title}</summary><Markdown text={r.body} className="article article-strategy mt-2 text-sm" /></details></li>)}</ul>
                </details>
              )}
              {edit !== s.id && <details className="mt-3"><summary className="sm cursor-pointer">Delete this section</summary><form action={deleteSection.bind(null, s.id)} className="mt-2"><Submit className="btn btn-sm btn-danger" confirm="Delete this section and its comments?">Delete section</Submit></form></details>}
            </section>
          )
        })}
      </div>
    </div>
  )
}

function Comment({ c, clientName }: { c: typeof strategyComments.$inferSelect; clientName: string }) {
  return (
    <div className={`rounded-lg px-3 py-2 ${c.fromTeam ? 'bg-[#1b1b1b]' : 'bg-blue-bg'} ${c.resolvedAt ? 'opacity-60' : ''}`}>
      <div className="flex items-center gap-2 text-xs text-muted"><b className="text-ink">{c.authorName || (c.fromTeam ? 'Team' : 'Client')}</b><span className="pill px-1.5 py-0">{c.fromTeam ? 'Whissel' : clientName}</span>{when(c.createdAt)}
        <form action={resolveStrategyComment.bind(null, c.id, !c.resolvedAt)} className="ml-auto"><Submit className="text-xs font-semibold text-orange-soft">{c.resolvedAt ? 'Reopen' : 'Resolve'}</Submit></form></div>
      <p className="mt-1 text-sm whitespace-pre-line">{c.body}</p>
    </div>
  )
}
