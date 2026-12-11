'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { addTags, deleteTags, mergeTags, renameTag } from '@/actions/library'
import type { LibTag } from '@/lib/libraryData'
import { plural } from './shared'

// Add tags (several at once), rename in place, tick to delete or merge. Deleting a tag leaves the photos alone.
export function ManageTags({ clientId, tags }: { clientId: string; tags: LibTag[] }) {
  const router = useRouter(), [busy, start] = useTransition()
  const [text, setText] = useState(''), [ticked, setTicked] = useState<Set<string>>(new Set()), [into, setInto] = useState(''), [err, setErr] = useState('')
  const run = (fn: () => Promise<{ ok: boolean; why?: string } | unknown>) => start(async () => {
    setErr('')
    try { const r = await fn() as { ok?: boolean; why?: string }; if (r && r.ok === false) setErr(r.why ?? 'That didn’t save.'); router.refresh() } catch (e) { setErr(e instanceof Error ? e.message : 'That didn’t save.') }
  })
  const tick = (id: string) => setTicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const picked = tags.filter((t) => ticked.has(t.id))

  return (
    <section className="panel mb-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) run(async () => { await addTags(clientId, text); setText('') }) }} className="grid content-start gap-2">
        <div className="boxh m-0">Add tags</div>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder={'One per line, or separated by commas\ne.g. Team, Clinic, Treatment'} aria-label="New tags" />
        <div><button className="btn btn-sm btn-primary" disabled={busy || !text.trim()}>Add tags</button></div>
      </form>
      <div className="grid content-start gap-2">
        <div className="boxh m-0">Tags</div>
        {!tags.length ? <p className="sm m-0">No tags yet.</p> : (
          <ul className="m-0 grid max-h-72 list-none gap-1 overflow-y-auto p-0">
            {tags.map((t) => (
              <li key={t.id} className="flex items-center gap-2">
                <input type="checkbox" checked={ticked.has(t.id)} onChange={() => tick(t.id)} aria-label={`Select ${t.name}`} className="!min-h-0 !w-4" />
                <input key={t.name} defaultValue={t.name} maxLength={60} aria-label={`Rename ${t.name}`} className="!min-h-9 flex-1 !py-1"
                  onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.name) run(() => renameTag(t.id, v)); else e.target.value = t.name }}
                  onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
                <span className="sm w-20 text-right">{plural(t.count, 'photo')}</span>
              </li>
            ))}
          </ul>
        )}
        {picked.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <b className="text-sm">{plural(picked.length, 'tag')} ticked</b>
            <button type="button" className="btn btn-sm btn-danger" disabled={busy} onClick={() => { if (confirm(`Delete ${plural(picked.length, 'tag')}? The photos stay; only the tags go.`)) run(async () => { await deleteTags([...ticked]); setTicked(new Set()) }) }}>Delete</button>
            <span className="sm">or merge into</span>
            <select value={into} onChange={(e) => setInto(e.target.value)} aria-label="Merge into" className="!min-h-9 !w-auto !py-1">
              <option value="">Choose a tag…</option>
              {tags.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button type="button" className="btn btn-sm" disabled={busy || !into} onClick={() => run(async () => { await mergeTags([...ticked], into); setTicked(new Set()); setInto('') })}>Merge</button>
          </div>
        )}
        {err && <p className="note-bad m-0">{err}</p>}
      </div>
    </section>
  )
}
