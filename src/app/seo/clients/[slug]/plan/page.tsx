import { seoClient, clientItems } from '@/lib/seoData'
import { PLAN_OPEN, STATUS_LABEL, seoTypes, addMonths, thisMonth, toPeriod, monthLabel, itemName, typeOne, cap, normKw } from '@/lib/seo'
import { MonthStep } from '@/components/seo'
import { planMonth } from '../../../actions'
import { PlanForm } from './PlanForm'

export default async function Plan({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ m?: string }> }) {
  const { slug } = await params
  const client = await seoClient(slug), m = toPeriod((await searchParams).m) ?? addMonths(thisMonth(), 1)
  const all = await clientItems(client.id)
  const carry = all.filter((i) => i.period && i.period < m && PLAN_OPEN.includes(i.status)).sort((a, b) => String(a.period).localeCompare(String(b.period)))
  const used = Object.fromEntries(all.filter((i) => i.keyword).map((i) => [normKw(i.keyword), monthLabel(i.period)]))
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="m-0 text-[32px]">Plan {monthLabel(m)}</h2><MonthStep month={m} href={(x) => `/seo/clients/${slug}/plan?m=${x.slice(0, 7)}`} /></div>
      <PlanForm key={m} action={planMonth.bind(null, client.id)} month={m} monthName={monthLabel(m)} used={used}
        carry={carry.map((i) => ({ id: i.id, kind: i.kind, name: itemName(i), note: `${cap(typeOne(client, i.kind))} · ${monthLabel(i.period)} · ${STATUS_LABEL[i.status]}` }))}
        boxes={seoTypes(client).map((t) => ({ kind: t.kind, label: t.label, target: t.target, have: all.filter((i) => i.kind === t.kind && i.period === m).map((i) => ({ id: i.id, name: itemName(i), status: i.status })) }))} />
    </>
  )
}
