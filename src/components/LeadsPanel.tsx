import Link from 'next/link'
import { and, desc, eq, gte, lt, ne } from 'drizzle-orm'
import { db } from '@/db'
import { leads } from '@/db/schema'
import { LEAD_SOURCE, leadDay, monthRange } from '@/lib/leads'
import { addMonths, thisMonth } from '@/lib/seo'
import { Change } from './Stat'
import { LeadPill } from './LeadPill'

// this month's and last month's leads on a client's marketing overview
export async function LeadsPanel({ clientId, href, portal }: { clientId: string; href: string; portal?: boolean }) {
  const ym = thisMonth().slice(0, 7), prev = addMonths(thisMonth(), -1).slice(0, 7)
  const [a] = monthRange(prev), [cur, b] = monthRange(ym)
  const list = await db.select().from(leads).where(and(eq(leads.clientId, clientId), ne(leads.status, 'spam'), gte(leads.receivedAt, a), lt(leads.receivedAt, b))).orderBy(desc(leads.receivedAt))
  const now = list.filter((l) => l.receivedAt >= cur), last = list.length - now.length
  const tile = (n: number, label: React.ReactNode) => <div className="grid rounded-lg bg-[#1b1b1b] px-3 py-2.5"><b className="font-display text-3xl leading-none font-normal">{n}</b><span className="mt-1 text-xs text-muted">{label}</span></div>
  return (
    <section className="panel">
      <div className="mb-3 flex items-center justify-between gap-3"><h2 className="m-0">Leads</h2><Link href={href} className="btn btn-sm">All leads →</Link></div>
      <div className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
        <div className="grid grid-cols-2 gap-2">
          {tile(now.length, <>This month <Change value={last ? ((now.length - last) / last) * 100 : null} /></>)}
          {tile(last, 'Last month')}
          {portal ? <>{tile(now.filter((l) => ['meta', 'google', 'tiktok'].includes(l.source)).length, 'From ads')}{tile(now.filter((l) => l.source === 'website').length, 'From your website')}</>
            : <>{tile(now.filter((l) => l.status === 'new' && !l.spamGuess).length, 'Not contacted')}{tile(now.filter((l) => ['booked', 'won'].includes(l.status)).length, 'Booked or won')}</>}
        </div>
        {list.length ? <ul className="grid content-start gap-1">{list.slice(0, 5).map((l) => <li key={l.id} className="flex items-center gap-3 rounded-md px-2 py-1.5 text-sm"><span className="w-14 flex-none text-xs text-muted">{leadDay(l.receivedAt).replace(/, \d{4}$/, '')}</span><b className="truncate">{l.name || 'No name'}</b><span className="truncate text-xs text-muted">{LEAD_SOURCE[l.source] ?? l.source}{l.campaign ? ` · ${l.campaign}` : ''}</span>{!portal && <span className="ml-auto"><LeadPill status={l.status} guess={l.spamGuess} /></span>}</li>)}</ul>
          : <p className="sm">No leads in the last two months.</p>}
      </div>
    </section>
  )
}
