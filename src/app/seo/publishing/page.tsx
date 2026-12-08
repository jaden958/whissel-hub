import Link from 'next/link'
import { and, desc, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import { contentItems, clients } from '@/db/schema'
import { queue, type QueueRow } from '@/lib/seoData'
import { SEO_KINDS, KIND_LABEL, shortDay, shortUrl } from '@/lib/format'
import { itemName, monthLabel, typeOne, cap, torontoDay, thisMonth, toPeriod } from '@/lib/seo'
import { PageHead } from '@/components/PageHead'
import { ClientLogo } from '@/components/ClientLogo'
import { AutoSubmit, Submit } from '@/components/Buttons'
import { Ext } from '@/components/seo'
import { setPublishDate, spreadAction } from '../actions'

// approved → (Grok puts it in WordPress) → scheduled → published on its date
export default async function Publishing({ searchParams }: { searchParams: Promise<{ k?: string; c?: string }> }) {
  const sp = await searchParams, kf = SEO_KINDS.includes(sp.k ?? '') ? sp.k! : ''
  const [ready, recent] = await Promise.all([
    queue(['approved', 'scheduled']),
    db.select({ id: contentItems.id, kind: contentItems.kind, slot: contentItems.slot, period: contentItems.period, keyword: contentItems.keyword, title: contentItems.title, liveUrl: contentItems.liveUrl, publishedAt: contentItems.publishedAt, clientName: clients.name })
      .from(contentItems).innerJoin(clients, eq(clients.id, contentItems.clientId))
      .where(and(inArray(contentItems.status, ['published', 'optimized']), inArray(contentItems.kind, SEO_KINDS))).orderBy(desc(contentItems.publishedAt)).limit(12),
  ])
  const pool = ready.filter((i) => (!kf || i.kind === kf) && (!sp.c || i.clientSlug === sp.c))
  const back = `/seo/publishing${kf || sp.c ? `?${new URLSearchParams({ ...(kf ? { k: kf } : {}), ...(sp.c ? { c: sp.c } : {}) })}` : ''}`
  const groups = [...new Map(pool.map((i) => [i.clientSlug, i])).values()].map((first) => {
    const mine = pool.filter((i) => i.clientSlug === first.clientSlug)
    return { c: first, undated: mine.filter((i) => i.status === 'approved' && !i.publishDate), waiting: mine.filter((i) => i.status === 'approved' && i.publishDate), wp: mine.filter((i) => i.status === 'scheduled') }
  }).sort((a, b) => b.undated.length - a.undated.length || a.c.clientName.localeCompare(b.c.clientName))
  const undatedTotal = groups.reduce((a, g) => a + g.undated.length, 0)
  const kinds = SEO_KINDS.filter((k) => ready.some((i) => i.kind === k))
  return (
    <>
      <PageHead title="Publishing">
        <nav className="chips" aria-label="Type"><Link href="/seo/publishing" aria-current={kf ? undefined : 'page'}>All<b>{ready.length}</b></Link>{kinds.map((k) => <Link key={k} href={`/seo/publishing?k=${k}`} aria-current={kf === k ? 'page' : undefined}>{KIND_LABEL[k]}<b>{ready.filter((i) => i.kind === k).length}</b></Link>)}</nav>
      </PageHead>
      <div className="stats grid-cols-3">
        <div className="stat"><span>Need a date</span><b className={undatedTotal ? 'text-orange-soft' : ''}>{undatedTotal}</b><small>Approved, no publish date yet</small></div>
        <div className="stat"><span>Waiting for Grok</span><b>{groups.reduce((a, g) => a + g.waiting.length, 0)}</b><small>Dated; Grok schedules them in WordPress</small></div>
        <div className="stat"><span>In WordPress</span><b>{groups.reduce((a, g) => a + g.wp.length, 0)}</b><small>Scheduled; they go live on their date</small></div>
      </div>
      {!groups.length && <p className="panel text-center text-muted">Nothing approved or scheduled right now.</p>}
      <div className="grid gap-4">
        {groups.map((g) => {
          const month = toPeriod(g.undated[0]?.period) ?? thisMonth()
          return (
            <section key={g.c.clientSlug} className="panel p-0">
              <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
                <ClientLogo client={{ name: g.c.clientName, logoUrl: g.c.logoUrl, website: g.c.website }} size={32} />
                <Link href={`/seo/clients/${g.c.clientSlug}/deliverables`} className="font-bold no-underline hover:underline">{g.c.clientName}</Link>
                <span className="ml-auto flex flex-wrap gap-2 text-[13px] text-muted">{g.undated.length > 0 && <b className="text-orange-soft">{g.undated.length} need a date</b>}<span>{g.waiting.length} waiting for Grok</span><span>{g.wp.length} in WordPress</span></span>
                {g.undated.length > 1 && <form action={spreadAction.bind(null, g.undated.map((i) => i.id), month, back)}><Submit className="btn btn-sm">Spread across {monthLabel(month)}</Submit></form>}
              </div>
              {g.undated.length > 0 && <ul className="divide-y divide-line">{g.undated.map((i) => <PubRow key={i.id} i={i} back={back} />)}</ul>}
              {g.waiting.length + g.wp.length > 0 && (
                <details className={g.undated.length ? 'border-t border-line' : ''}>
                  <summary className="cursor-pointer px-5 py-3 text-sm text-muted hover:text-ink">Dated and scheduled ({g.waiting.length + g.wp.length})</summary>
                  <ul className="divide-y divide-line border-t border-line">{[...g.waiting.sort(byDate), ...g.wp.sort(byDate)].map((i) => <PubRow key={i.id} i={i} back={back} />)}</ul>
                </details>
              )}
            </section>
          )
        })}
      </div>
      <section className="panel mt-6">
        <h2>Recently published</h2>
        {recent.length ? <table className="table"><thead><tr><th>Deliverable</th><th>Client</th><th>Published</th><th>Link</th></tr></thead><tbody>
          {recent.map((i) => <tr key={i.id}><td><Link href={`/seo/items/${i.id}`} className="font-semibold no-underline hover:underline">{itemName(i)}</Link></td><td className="text-muted">{i.clientName}</td><td className="whitespace-nowrap text-muted">{i.publishedAt ? shortDay(i.publishedAt) : '—'}</td><td>{i.kind === 'gbp' ? <span className="sm">On Google</span> : <Ext url={i.liveUrl} text={shortUrl(i.liveUrl)} />}</td></tr>)}
        </tbody></table> : <p className="text-muted">Nothing published yet.</p>}
      </section>
    </>
  )
}

const byDate = (a: QueueRow, b: QueueRow) => (a.publishDate || '9999').localeCompare(b.publishDate || '9999')

function PubRow({ i, back }: { i: QueueRow; back: string }) {
  const today = torontoDay(), d = i.publishDate
  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3">
      <div className="grid min-w-0 flex-1"><Link href={`/seo/items/${i.id}`} className="truncate font-semibold no-underline hover:underline">{itemName(i)}</Link><span className="text-xs text-muted">{cap(typeOne({ contentTypes: i.contentTypes }, i.kind))} · {monthLabel(i.period)}</span></div>
      {i.status === 'scheduled' ? (
        <><span className="pill pill-blue">In WordPress</span>{i.liveUrl && <Ext url={i.liveUrl} text="WordPress ↗" />}<span className="w-32 text-right text-sm font-semibold">{d ? shortDay(d) : '—'}</span></>
      ) : (
        <>
          {!d ? <span className="pill pill-amber">No date</span> : <span className={`text-sm font-semibold ${d < today ? 'text-red' : d === today ? 'text-amber' : 'text-muted'}`}>{d < today ? 'Late · ' : d === today ? 'Today · ' : ''}</span>}
          <form action={setPublishDate.bind(null, i.id, back)} className="w-40">
            <AutoSubmit><input type="date" name="date" defaultValue={d ?? ''} min={today} aria-label={`Publish date for ${itemName(i)}`} /></AutoSubmit>
          </form>
        </>
      )}
    </li>
  )
}
