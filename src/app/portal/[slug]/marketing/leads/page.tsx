import Link from 'next/link'
import { and, desc, eq, gte, lt, ne } from 'drizzle-orm'
import { db } from '@/db'
import { leads } from '@/db/schema'
import { portalPage } from '@/lib/portal'
import { LEAD_SOURCE, MONTHS, leadDay, monthRange } from '@/lib/leads'
import { thisMonth } from '@/lib/seo'
import { MarketingNav } from '../MarketingNav'

// the client's own leads (spam is never shown, nor the team's notes)
export default async function PortalLeads({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ m?: string }> }) {
  const { slug } = await params
  const ctx = await portalPage(slug, (c) => c.client.leadsInPortal)
  if (ctx.locked) return null
  const sp = await searchParams, now = thisMonth().slice(0, 7), m = sp.m === 'all' ? 'all' : /^\d{4}-\d{2}$/.test(sp.m ?? '') ? sp.m! : now
  const r = m === 'all' ? null : monthRange(m), base = `/portal/${slug}/marketing`
  const list = await db.select({ receivedAt: leads.receivedAt, name: leads.name, email: leads.email, phone: leads.phone, message: leads.message, fields: leads.fields, source: leads.source, campaign: leads.campaign })
    .from(leads).where(and(eq(leads.clientId, ctx.client.id), ne(leads.status, 'spam'), r ? gte(leads.receivedAt, r[0]) : undefined, r ? lt(leads.receivedAt, r[1]) : undefined)).orderBy(desc(leads.receivedAt)).limit(500)
  const shift = (d: number) => { const x = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + d, 1)); return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}` }
  const link = (x: string) => `${base}/leads${x === now ? '' : `?m=${x}`}`
  return (
    <>
      <h1 className="mb-5">Marketing</h1>
      <MarketingNav base={base} report={ctx.client.reportInPortal} leads />
      <nav className="mstep mb-4 w-fit" aria-label="Month">
        {m === 'all' ? <Link className="today" href={link(now)}>This month</Link> : <Link href={link(shift(-1))} aria-label="Previous month">←</Link>}
        <span className="mlabel">{m === 'all' ? 'All time' : `${MONTHS[+m.slice(5) - 1].slice(0, 3)} ${m.slice(0, 4)}`}</span>
        {m !== 'all' && (m < now ? <Link href={link(shift(1))} aria-label="Next month">→</Link> : <span className="w-9" />)}
        {m !== 'all' && <Link className="today" href={`${base}/leads?m=all`}>All time</Link>}
      </nav>
      <div className="stats grid-cols-1 sm:grid-cols-3">
        <div className="stat"><span>Leads{m === 'all' ? '' : ` · ${MONTHS[+m.slice(5) - 1]}`}</span><b>{list.length}</b><small>From your ads and website</small></div>
        <div className="stat"><span>From ads</span><b>{list.filter((l) => ['meta', 'google', 'tiktok'].includes(l.source)).length}</b><small>Meta, Google and TikTok</small></div>
        <div className="stat"><span>From your website</span><b>{list.filter((l) => l.source === 'website').length}</b><small>Contact forms</small></div>
      </div>
      {list.length ? (
        <div className="panel overflow-x-auto p-1.5"><table className="table">
          <thead><tr><th>Date</th><th>Name and contact</th><th>Source</th><th>Details</th></tr></thead>
          <tbody>{list.map((l, i) => (
            <tr key={i}>
              <td className="whitespace-nowrap align-top text-muted">{leadDay(l.receivedAt)}</td>
              <td className="align-top"><b>{l.name || 'No name'}</b><div className="grid text-[13px]">{l.email && <a href={`mailto:${l.email}`} className="text-orange-soft">{l.email}</a>}{l.phone && <a href={`tel:${l.phone.replace(/[^\d+]/g, '')}`} className="text-orange-soft">{l.phone}</a>}</div></td>
              <td className="align-top text-[13px] text-muted">{LEAD_SOURCE[l.source] ?? l.source}{l.campaign && <div>{l.campaign}</div>}</td>
              <td className="max-w-md align-top text-[13px]">{Object.entries(l.fields).map(([k, v]) => <span key={k} className="mr-3"><em className="text-muted not-italic">{k}:</em> {v}</span>)}{l.message && <p>{l.message}</p>}</td>
            </tr>))}</tbody>
        </table></div>
      ) : <p className="panel text-center text-muted">No leads {m === 'all' ? 'yet' : 'this month'}.</p>}
    </>
  )
}
