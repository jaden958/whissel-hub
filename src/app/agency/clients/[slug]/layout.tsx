import Link from 'next/link'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { pipelineDeals } from '@/db/schema'
import { requireClientAccess } from '@/lib/perm'
import { isMkt, shortUrl } from '@/lib/format'
import { ClientLogo } from '@/components/ClientLogo'
import { StagePill, TierPill } from '@/components/Pills'
import { Tabs } from '@/components/Tabs'

const OLD_HUB = process.env.CURRENT_HUB_URL // the current (non-Next.js) hub, until the SEO and Marketing hubs are rebuilt

export default async function ClientLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const { client } = await requireClientAccess(slug)
  const deal = await db.query.pipelineDeals.findFirst({ where: eq(pipelineDeals.clientId, client.id) })
  const seo = client.contentTypes.some((t) => !isMkt(t.kind)), mkt = client.contentTypes.some((t) => isMkt(t.kind))
  const base = `/agency/clients/${slug}`
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ClientLogo client={client} size={64} />
          <div>
            <h1 className="m-0">{client.name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {deal && <Link href={`/agency/pipeline/${deal.id}`} className="no-underline"><StagePill stage={deal.stage} /></Link>}
              <TierPill tier={deal?.tier} />
              {client.website && <a href={client.website} target="_blank" rel="noopener noreferrer" className="text-sm text-orange-soft">{shortUrl(client.website)} ↗</a>}
              {!client.active && <span className="pill pill-red">Archived</span>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {seo && <Link className="btn btn-sm" href={OLD_HUB ? `${OLD_HUB}/#/go/seo/${slug}` : '/seo'}>SEO Hub</Link>}
          {mkt && <Link className="btn btn-sm" href={OLD_HUB ? `${OLD_HUB}/#/go/marketing/${slug}` : '/marketing'}>Marketing Hub</Link>}
          <Link className="btn btn-sm" href={OLD_HUB ? `${OLD_HUB}/#/portal/${slug}` : '/portal'}>View as client</Link>
        </div>
      </div>
      <Tabs base={base} label={client.name} items={[['', 'Overview'], ...(deal?.stage === 'onboarding' ? [['onboarding', 'Onboarding'] as [string, string]] : []), ['settings', 'Settings'], ['connections', 'Connections'], ['access', 'Portal access']]} />
      {children}
    </>
  )
}
