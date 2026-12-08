import Link from 'next/link'
import { pipelineDeals, users } from '@/db/schema'
import { STAGES, TIERS } from '@/lib/format'
import { Submit } from '@/components/Buttons'
import { saveDeal, deleteDeal } from './actions'

type Deal = typeof pipelineDeals.$inferSelect
type Person = Pick<typeof users.$inferSelect, 'id' | 'name' | 'email'>

export function DealForm({ deal, team, admin }: { deal: Deal | null; team: Person[]; admin: boolean }) {
  return (
    <form action={saveDeal.bind(null, deal?.id ?? null)} className="panel grid gap-4">
      <h2 className="m-0">{deal ? 'Details' : 'Prospect'}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>Business name<input name="name" required maxLength={120} defaultValue={deal?.name} placeholder="e.g. Northside Physio" /></label>
        <label>Website<input name="website" inputMode="url" defaultValue={deal?.website ?? ''} placeholder="northsidephysio.ca" /></label>
        <label>Contact name<input name="contactName" defaultValue={deal?.contactName ?? ''} /></label>
        <label>Contact email<input name="contactEmail" type="email" defaultValue={deal?.contactEmail ?? ''} /></label>
        <label>Tier<select name="tier" defaultValue={deal?.tier ?? ''}><option value="">Not set</option>{TIERS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>Owner<select name="ownerId" defaultValue={deal?.ownerId ?? ''}><option value="">Nobody yet</option>{team.map((p) => <option key={p.id} value={p.id}>{p.name || p.email}</option>)}</select></label>
        {!deal && <label>Stage<select name="stage" defaultValue="prospect">{STAGES.filter((s) => s.key !== 'lost').map((s) => <option key={s.key} value={s.key}>{s.one}</option>)}</select></label>}
        {deal?.pitchedOn && <label>Pitched on<input type="date" name="pitchedOn" defaultValue={deal.pitchedOn} /></label>}
        {deal && ['onboarding', 'active', 'lost'].includes(deal.stage) && <label>Signed on<input type="date" name="signedOn" defaultValue={deal.signedOn ?? ''} /></label>}
        {deal?.onboardedOn && <label>Active since<input type="date" name="onboardedOn" defaultValue={deal.onboardedOn} /></label>}
      </div>
      <fieldset className="flex gap-5"><legend className="mb-1.5 text-sm font-semibold">Services</legend>
        {[['seo', 'SEO'], ['marketing', 'Marketing']].map(([k, l]) => <label key={k} className="flex items-center gap-2 font-normal"><input type="checkbox" name="services" value={k} defaultChecked={deal?.services.includes(k)} /> {l}</label>)}
      </fieldset>
      <label>Notes<textarea name="notes" rows={3} defaultValue={deal?.notes ?? ''} placeholder="Anything the team should know" /></label>
      <div className="flex flex-wrap items-center gap-2.5">
        <Submit>{deal ? 'Save' : 'Add to pipeline'}</Submit>
        <Link href="/agency/pipeline" className="btn">{deal ? 'Back' : 'Cancel'}</Link>
        {deal && admin && <Submit className="btn btn-ghost btn-danger ml-auto" confirm="Delete this pipeline entry? The client in the hub (if any) isn’t touched." formAction={deleteDeal.bind(null, deal.id)}>Delete</Submit>}
      </div>
    </form>
  )
}
