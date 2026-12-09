import Link from 'next/link'
import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import { contentItems } from '@/db/schema'
import { portalPage, VISIBLE } from '@/lib/portal'
import { LIVE, monthLabel, itemName, typeOne, cap, dayOf } from '@/lib/seo'
import { shortDay } from '@/lib/format'
import { RowLink } from '@/components/Buttons'
import { StatusTag } from '../StatusTag'

const SHOW = [['waiting', 'Waiting for you', ['client_review']], ['revising', 'We’re revising', ['changes_requested']], ['approved', 'Approved', ['approved', 'scheduled']], ['live', 'Live', LIVE]] as const

// everything the client can see, starting with what's waiting for them
export default async function Review({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ show?: string }> }) {
  const { slug } = await params
  const ctx = await portalPage(slug)
  if (ctx.locked) return null
  const { client } = ctx, base = `/portal/${slug}`, sp = await searchParams
  const items = await db.select().from(contentItems).where(and(eq(contentItems.clientId, client.id), inArray(contentItems.status, VISIBLE)))
  const show = SHOW.find(([k]) => k === sp.show) ?? SHOW[0], list = items.filter((i) => (show[2] as readonly string[]).includes(i.status))
  const months = [...new Set(list.map((i) => i.period ?? ''))].sort((a, b) => (show[0] === 'live' ? b.localeCompare(a) : (a || '9999').localeCompare(b || '9999')))
  const name = (i: (typeof items)[number]) => (i.kind === 'gbp' ? itemName(i) : i.title || i.keyword || 'Untitled')
  const waiting = items.filter((i) => i.status === 'client_review')
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h1>Review</h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <nav className="chips" aria-label="Show">{SHOW.map(([k, l, sts]) => <Link key={k} href={k === 'waiting' ? `${base}/review` : `${base}/review?show=${k}`} aria-current={show[0] === k ? 'page' : undefined}>{l}<b>{items.filter((i) => (sts as readonly string[]).includes(i.status)).length}</b></Link>)}</nav>
          {ctx.canApprove && waiting.length > 0 && <Link href={`${base}/items/${waiting[0].id}?run=1`} className="btn btn-primary">▶ Start review ({waiting.length})</Link>}
        </div>
      </div>
      {!list.length && <p className="panel text-center text-muted">{show[0] === 'waiting' ? 'Nothing waiting for your review. We’ll let you know when there is.' : 'Nothing here yet.'}</p>}
      <div className="grid gap-4">
        {months.map((p) => { const rows = list.filter((i) => (i.period ?? '') === p)
          return (
            <section key={p} className="panel p-0">
              <div className="flex items-center gap-3 border-b border-line px-5 py-3"><b className="font-display text-[22px] font-normal">{p ? monthLabel(p) : 'No month'}</b><span className="pill">{rows.length}</span></div>
              <div className="overflow-x-auto p-1.5"><table className="table">
                <thead><tr><th>Deliverable</th><th>Type</th><th>Date</th><th>Status</th></tr></thead>
                <tbody>{rows.map((i) => (
                  <RowLink key={i.id} href={`${base}/items/${i.id}`}>
                    <td><Link href={`${base}/items/${i.id}`} className="font-semibold no-underline hover:underline">{name(i)}</Link>{i.kind === 'gbp' && i.body && <div className="sm max-w-lg truncate">{i.body}</div>}</td>
                    <td className="whitespace-nowrap text-muted">{cap(typeOne(client, i.kind))}</td>
                    <td className="whitespace-nowrap text-muted">{dayOf(i) ? shortDay(dayOf(i)) : '—'}</td>
                    <td><StatusTag status={i.status} /></td>
                  </RowLink>))}</tbody>
              </table></div>
            </section>
          ) })}
      </div>
    </>
  )
}
