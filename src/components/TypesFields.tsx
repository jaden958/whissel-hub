import { KIND_LABEL, MKT_KINDS, SEO_KINDS } from '@/lib/format'
import type { ContentType } from '@/db/schema'

// deliverable types with a monthly target, for both hubs
export function TypesFields({ value }: { value: ContentType[] }) {
  const has = new Map(value.map((t) => [t.kind, t]))
  const group = (title: string, kinds: string[], hint: string) => (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-semibold">{title} <span className="sm font-normal">· {hint}</span></legend>
      <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {kinds.map((k) => (
          <div key={k} className="flex items-center justify-between gap-3 rounded-lg bg-panel-2 px-3 py-2">
            <label className="flex flex-1 items-center gap-2.5 font-normal"><input type="checkbox" name="kinds" value={k} defaultChecked={has.has(k)} /> {KIND_LABEL[k]}</label>
            <input name={`target_${k}`} type="number" min={0} max={500} defaultValue={has.get(k)?.target ?? ''} aria-label={`${KIND_LABEL[k]} a month`} placeholder="/mo" className="w-20 min-h-9" />
          </div>
        ))}
      </div>
    </fieldset>
  )
  return <div className="grid gap-5">{group('SEO deliverables', SEO_KINDS, 'number a month')}{group('Marketing creative', MKT_KINDS, 'number a month, optional')}</div>
}
