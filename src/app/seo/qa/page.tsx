import Link from 'next/link'
import { requireAgency } from '@/lib/perm'
import { queue, type QueueRow } from '@/lib/seoData'
import { QA1, QA2, QA1_NAME, QA2_NAME, addMonths, thisMonth, monthLabel, itemName, typeOne, mParam } from '@/lib/seo'
import { PageHead } from '@/components/PageHead'
import { ClientLogo } from '@/components/ClientLogo'
import { AutoSubmit, RowLink } from '@/components/Buttons'

type SP = { stage?: string; c?: string; m?: string }
const STATUS = { qa: 'internal_qa', final: 'final_qa' } as const

export default async function QA({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireAgency(), sp = await searchParams
  const stage = sp.stage === 'qa' || sp.stage === 'final' || sp.stage === 'all' ? sp.stage : me.firstReviewer ? 'qa' : me.finalReviewer ? 'final' : 'all'
  const all = await queue(['internal_qa', 'final_qa', 'qa_failed'])
  const waiting = all.filter((r) => (stage === 'all' ? r.status !== 'qa_failed' : r.status === STATUS[stage]))
  const byClient = waiting.filter((r) => !sp.c || r.clientSlug === sp.c)
  // with no month picked: the earliest month with something waiting (overdue first), else next month
  const next = mParam(addMonths(thisMonth(), 1))
  const due = byClient.map((r) => r.period?.slice(0, 7)).filter((x): x is string => !!x && x <= next).sort()[0]
  const m = sp.m === 'all' ? '' : /^\d{4}-\d{2}$/.test(sp.m ?? '') ? sp.m! : due ?? next
  const rows = byClient.filter((r) => !m || r.period?.slice(0, 7) === m)
  const failed = all.filter((r) => r.status === 'qa_failed' && (!sp.c || r.clientSlug === sp.c))
  const months = [...new Set([...byClient.map((r) => r.period?.slice(0, 7) ?? ''), next])].filter(Boolean).sort()
  const clients = [...new Map(waiting.map((r) => [r.clientSlug, r.clientName])).entries()].sort((a, b) => a[1].localeCompare(b[1]))
  const mine = stage !== 'all' && (stage === 'qa' ? me.firstReviewer : me.finalReviewer)
  const link = (s: string) => { const p = new URLSearchParams({ stage: s }); if (sp.c) p.set('c', sp.c); if (sp.m) p.set('m', sp.m); return `/seo/qa?${p}` }
  const count = (s: 'qa' | 'final') => all.filter((r) => r.status === STATUS[s] && (!sp.c || r.clientSlug === sp.c)).length
  const runQuery = `run=${stage}&c=${encodeURIComponent(sp.c ?? '')}&m=${m}`
  const title = stage === 'qa' ? `${QA1_NAME} - Quality Assurance` : stage === 'final' ? `${QA2_NAME} - Quality Assurance` : 'Quality Assurance'
  return (
    <>
      <PageHead title={title}>
        <nav className="chips" aria-label="Stage">
          <Link href={link('qa')} aria-current={stage === 'qa' ? 'page' : undefined}>{QA1_NAME}<b>{count('qa')}</b></Link>
          <Link href={link('final')} aria-current={stage === 'final' ? 'page' : undefined}>{QA2_NAME}<b>{count('final')}</b></Link>
          <Link href={link('all')} aria-current={stage === 'all' ? 'page' : undefined}>Both</Link>
        </nav>
        <form method="get" className="flex gap-2">
          <input type="hidden" name="stage" value={stage} />
          <AutoSubmit>
            <span className="flex gap-2">
              <select name="c" defaultValue={sp.c ?? ''} aria-label="Client" className="w-auto"><option value="">All clients ({waiting.length})</option>{clients.map(([s, n]) => <option key={s} value={s}>{n} ({waiting.filter((r) => r.clientSlug === s).length})</option>)}</select>
              <select name="m" defaultValue={m || 'all'} aria-label="Month" className="w-auto"><option value="all">All months ({byClient.length})</option>{months.map((x) => <option key={x} value={x}>{monthLabel(`${x}-01`)} ({byClient.filter((r) => r.period?.slice(0, 7) === x).length})</option>)}</select>
            </span>
          </AutoSubmit>
          <noscript><button className="btn">Show</button></noscript>
        </form>
        {mine && rows.length > 0 && <Link href={`/seo/items/${rows[0].id}?${runQuery}`} className="btn btn-primary">▶ Start ({rows.length})</Link>}
      </PageHead>
      {stage !== 'all' && !mine && <p className="sm -mt-2 mb-4">Only {stage === 'qa' ? QA1_NAME : QA2_NAME} can pass or send back items at this stage. You can open them to read.</p>}
      {rows.length ? <ByMonth rows={rows} showStage={stage === 'all'} run={mine ? runQuery : ''} />
        : <p className="panel text-center text-muted">Nothing waiting for {stage === 'qa' ? QA1 : stage === 'final' ? QA2 : 'QA'}{m ? ` in ${monthLabel(`${m}-01`)}` : ''}.</p>}
      {stage === 'qa' && failed.length > 0 && <section className="mt-8"><h2 className="mb-3">Sent back to writers ({failed.length})</h2><ByMonth rows={failed} showStage={false} run="" /></section>}
    </>
  )
}

function ByMonth({ rows, showStage, run }: { rows: QueueRow[]; showStage: boolean; run: string }) {
  const months = [...new Set(rows.map((r) => r.period ?? ''))].sort((a, b) => (a || '9999').localeCompare(b || '9999'))
  return (
    <div className="grid gap-4">
      {months.map((p) => { const list = rows.filter((r) => (r.period ?? '') === p)
        return (
          <section key={p} className="panel p-0">
            <div className="flex items-center gap-3 border-b border-line px-5 py-3"><b className="font-display text-[22px] font-normal">{p ? monthLabel(p) : 'No month'}</b><span className="pill">{list.length}</span></div>
            <div className="overflow-x-auto p-1.5"><table className="table">
              <thead><tr><th>Deliverable</th><th>Client</th>{showStage && <th>Stage</th>}</tr></thead>
              <tbody>{list.map((r, n) => { const href = `/seo/items/${r.id}${run ? `?${run}` : ''}`, first = n === 0 || list[n - 1].clientSlug !== r.clientSlug
                return (
                  <RowLink key={r.id} href={href} className={first && n ? '[&>td]:border-t-2 [&>td]:border-t-line' : ''}>
                    <td><div className="flex items-center gap-3"><ClientLogo client={{ name: r.clientName, logoUrl: r.logoUrl, website: r.website }} size={30} /><div className="grid"><Link href={href} className="font-semibold no-underline hover:underline">{itemName(r)}</Link><span className="text-xs text-muted">{typeOne({ contentTypes: r.contentTypes }, r.kind).replace(/^./, (x) => x.toUpperCase())}{r.title && r.title !== r.keyword && r.kind !== 'gbp' ? ` · ${r.title}` : ''}</span></div></div></td>
                    <td className="whitespace-nowrap text-muted">{r.clientName}</td>
                    {showStage && <td><span className={`pill ${r.status === 'final_qa' ? 'pill-orange' : 'pill-amber'}`}>{r.status === 'final_qa' ? QA2_NAME : QA1_NAME}</span></td>}
                  </RowLink>) })}</tbody>
            </table></div>
          </section>
        ) })}
    </div>
  )
}
