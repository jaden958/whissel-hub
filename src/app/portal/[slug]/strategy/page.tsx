import { and, asc, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import { strategySections, strategyComments } from '@/db/schema'
import { portalPage } from '@/lib/portal'
import { when } from '@/lib/seo'
import { Markdown } from '@/components/Markdown'
import { Submit } from '@/components/Buttons'
import { portalStrategyComment } from '@/actions/portal'

// the client's SEO strategy, the sections they can see, with a place to comment on each
export default async function Strategy({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await portalPage(slug, (c) => c.seo)
  if (ctx.locked) return null
  const { client } = ctx
  const sections = await db.select().from(strategySections).where(and(eq(strategySections.clientId, client.id), eq(strategySections.clientVisible, true))).orderBy(asc(strategySections.position))
  const notes = sections.length ? await db.select().from(strategyComments).where(inArray(strategyComments.sectionId, sections.map((s) => s.id))).orderBy(asc(strategyComments.createdAt)) : []
  if (!sections.length) return <><h1 className="mb-5">Strategy</h1><p className="panel text-center text-muted">Your strategy will show here once it’s ready.</p></>
  return (
    <>
      <h1 className="mb-5">Strategy</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav className="panel sticky top-4 grid gap-0.5 p-2" aria-label="Sections">{sections.map((s) => <a key={s.id} href={`#s-${s.id}`} className="truncate rounded-md px-3 py-2 text-sm no-underline hover:bg-panel-2">{s.title}</a>)}</nav>
        <div className="grid min-w-0 gap-5">
          {sections.map((s) => { const mine = notes.filter((n) => n.sectionId === s.id)
            return (
              <section key={s.id} id={`s-${s.id}`} className="panel min-w-0 scroll-mt-4">
                <h2 className="m-0 text-orange">{s.title}</h2><p className="sm mt-1 mb-3">Updated {when(s.updatedAt)}</p>
                {s.body.trim() ? <Markdown text={s.body} className="article article-strategy" /> : <p className="text-muted">Nothing written yet.</p>}
                <div className="mt-5 grid gap-2 border-t border-line pt-4">
                  <div className="boxh m-0">Questions and comments</div>
                  {mine.map((c) => <div key={c.id} className={`rounded-lg px-3 py-2 ${c.fromTeam ? 'bg-[#1b1b1b]' : 'bg-blue-bg'} ${c.resolvedAt ? 'opacity-60' : ''}`}><div className="text-xs text-muted"><b className="text-ink">{c.authorName || (c.fromTeam ? 'Whissel Strategies' : 'You')}</b> · {c.fromTeam ? 'Whissel' : client.name} · {when(c.createdAt)}{c.resolvedAt ? ' · answered' : ''}</div><p className="mt-1 text-sm whitespace-pre-line">{c.body}</p></div>)}
                  <form action={portalStrategyComment.bind(null, s.id)} className="flex gap-2"><input name="body" placeholder="Ask a question about this section" aria-label="Comment" required /><Submit className="btn btn-sm flex-none">Send</Submit></form>
                </div>
              </section>
            ) })}
        </div>
      </div>
    </>
  )
}
