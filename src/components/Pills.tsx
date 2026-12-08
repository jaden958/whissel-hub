import { stageOf } from '@/lib/format'

export const TierPill = ({ tier }: { tier: string | null | undefined }) =>
  tier ? <span className={`pill ${tier === 'high' ? 'pill-orange' : tier === 'mid' ? 'pill-blue' : ''}`}>{tier}</span> : null

export const StagePill = ({ stage }: { stage: string }) => {
  const s = stageOf(stage)
  const cls = { prospect: '', pitched: 'pill-blue', onboarding: 'pill-orange', active: 'pill-green', lost: 'pill-red' }[s.key]
  return <span className={`pill ${cls}`}>{s.one}</span>
}

export const ServicePills = ({ services }: { services: string[] }) =>
  services.length ? <span className="flex flex-wrap gap-1.5">{services.map((s) => <span key={s} className={`pill ${s === 'seo' ? 'pill-orange' : 'pill-blue'}`}>{s === 'seo' ? 'SEO' : 'Marketing'}</span>)}</span> : <span className="sm">—</span>
