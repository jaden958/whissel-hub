import Link from 'next/link'
import { Submit } from './Buttons'

type Opt = { id: string; name: string | null; email?: string }
type T = { title?: string; notes?: string | null; clientId?: string | null; assigneeId?: string | null; due?: string | null; status?: string; itemId?: string | null }

// add or edit a task
export function TaskForm({ action, t = {}, people, clients, item, mode, back }: { action: (fd: FormData) => void | Promise<void>; t?: T; people: Opt[]; clients: Opt[]; item?: { id: string; name: string } | null; mode: 'new' | 'edit'; back?: string }) {
  return (
    <form action={action} className="grid gap-4">
      {item && <><input type="hidden" name="itemId" value={item.id} /><p className="sm">For: <Link href={`/seo/items/${item.id}`} className="text-orange-soft">{item.name}</Link></p></>}
      <label>Task<input name="title" required maxLength={200} defaultValue={t.title ?? ''} placeholder="e.g. Add images to the December blogs" /></label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label>Client<select name="clientId" defaultValue={t.clientId ?? ''}><option value="">No client</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Assigned to<select name="assigneeId" defaultValue={t.assigneeId ?? ''}><option value="">Nobody yet</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name || p.email}</option>)}</select></label>
        <label>Due<input type="date" name="due" defaultValue={t.due ?? ''} /></label>
      </div>
      {mode === 'edit' && <label>Column<select name="status" defaultValue={t.status}><option value="todo">To do</option><option value="doing">Doing</option><option value="done">Done</option></select></label>}
      <label>Notes<textarea name="notes" rows={mode === 'new' ? 2 : 5} defaultValue={t.notes ?? ''} placeholder="Optional details, links, steps" /></label>
      <div className="flex gap-2"><Submit>{mode === 'new' ? 'Add task' : 'Save task'}</Submit>{back && <Link href={back} className="btn">Back to board</Link>}</div>
    </form>
  )
}
