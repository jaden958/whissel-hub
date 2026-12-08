'use client'
import { useState } from 'react'

type Item = Partial<Record<'keyword' | 'title' | 'category' | 'body' | 'cta' | 'content' | 'metaTitle' | 'metaDescription' | 'urlSlug' | 'linkedUrl' | 'liveUrl' | 'refreshStatus' | 'indexStatus' | 'period', string | null>> & { slot?: number | null }

// a text box with a live character count against the ideal length (green inside it, amber outside)
function Counted({ name, label, ideal, rows, value }: { name: string; label: string; ideal: [number, number]; rows?: number; value: string }) {
  const [v, setV] = useState(value), n = v.trim().length, ok = n >= ideal[0] && n <= ideal[1]
  return (
    <label>
      <span className="flex justify-between"><span>{label}</span><span className={`text-xs font-semibold ${!n ? 'text-muted' : ok ? 'text-green' : 'text-amber'}`}>{n} / {ideal[0]}–{ideal[1]}</span></span>
      {rows ? <textarea name={name} rows={rows} value={v} onChange={(e) => setV(e.target.value)} /> : <input name={name} value={v} onChange={(e) => setV(e.target.value)} />}
    </label>
  )
}

const Sel = ({ name, opts, value }: { name: string; opts: (string | [string, string])[]; value: string }) => (
  <select name={name} defaultValue={value}>{opts.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{l}</option> })}</select>
)

// the edit fields for one deliverable (add and edit)
export function ItemFields({ kind, i = {}, keywordLabel }: { kind: string; i?: Item; keywordLabel?: string }) {
  const v = (k: keyof Item) => String(i[k] ?? ''), month = i.period ? i.period.slice(0, 7) : ''
  if (kind === 'gbp') return (
    <>
      <div className="grid gap-4 sm:grid-cols-2"><label>Month<input type="month" name="period" defaultValue={month} /></label><label>Post #<Sel name="slot" opts={['1', '2', '3', '4']} value={String(i.slot ?? 1)} /></label></div>
      <div className="grid gap-4 sm:grid-cols-2"><label>Type<Sel name="category" opts={['Services', 'Blog', 'Offer', 'Event', 'Update']} value={v('category') || 'Services'} /></label>
        <label>Button<Sel name="cta" opts={['Contact Us', 'Book', 'Learn more', 'Call now', 'Order online', 'Sign up']} value={v('cta') || 'Contact Us'} /></label></div>
      <Counted name="body" label="Post copy" ideal={[100, 1500]} rows={7} value={v('body')} />
      <label>Linked page<input name="linkedUrl" inputMode="url" placeholder="https://" defaultValue={v('linkedUrl')} /></label>
      <label>Live post link(s) <span className="sm">one per line if it was posted to several locations</span><textarea name="liveUrl" rows={3} defaultValue={v('liveUrl')} /></label>
    </>
  )
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2"><label>{keywordLabel ?? (kind === 'location' ? 'Area / neighbourhood' : 'Target keyword')}<input name="keyword" defaultValue={v('keyword')} /></label><label>Month<input type="month" name="period" defaultValue={month} /></label></div>
      <label>Page title<input name="title" defaultValue={v('title')} /></label>
      {kind === 'blog' && <label>Category<input name="category" defaultValue={v('category')} /></label>}
      <label>Brief or notes for the writer<textarea name="body" rows={3} defaultValue={v('body')} /></label>
      <label>Article <span className="sm">Markdown: ## for headings, - for lists, **bold**, [link](https://…)</span><textarea name="content" rows={18} defaultValue={v('content')} className="font-mono text-[14px]" /></label>
      <Counted name="metaTitle" label="Meta title" ideal={[30, 60]} value={v('metaTitle')} />
      <Counted name="metaDescription" label="Meta description" ideal={[120, 160]} rows={2} value={v('metaDescription')} />
      <label>URL slug<input name="urlSlug" defaultValue={v('urlSlug')} placeholder="family-go-karting-budget" /></label>
      <label>Live URL<input name="liveUrl" inputMode="url" placeholder="https://" defaultValue={v('liveUrl')} /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>Indexing<Sel name="indexStatus" opts={[['unknown', 'Not checked'], ['pending', 'Pending'], ['indexed', 'Indexed'], ['not_indexed', 'Not indexed'], ['quota_exceeded', 'Quota exceeded']]} value={v('indexStatus') || 'unknown'} /></label>
        {kind === 'blog' && <label>Page refresh<Sel name="refreshStatus" opts={[['', '—'], 'Implemented', 'Optimized']} value={v('refreshStatus')} /></label>}
      </div>
    </>
  )
}
