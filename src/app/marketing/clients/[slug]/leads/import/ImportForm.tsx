'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useFormStatus } from 'react-dom'
import { leadsFromTable, parseTable, leadDay, type ImportLead } from '@/lib/leads'

// paste rows from the sheet (or pick a CSV): read and previewed here, then sent to the server in one go
export function ImportForm({ action, back }: { action: (json: string) => Promise<void>; back: string }) {
  const [text, setText] = useState(''), [rows, setRows] = useState<ImportLead[] | null>(null)
  const read = (t: string) => { setText(t); setRows(t.trim() ? leadsFromTable(parseTable(t)) : null) }
  const spam = rows?.filter((l) => l.spamGuess).length ?? 0, noDate = rows?.filter((l) => !l.receivedAt).length ?? 0
  return (
    <form action={async () => { if (rows?.length) await action(JSON.stringify(rows)) }} className="grid gap-4">
      <label>Paste rows<textarea rows={8} value={text} onChange={(e) => read(e.target.value)} placeholder={'Date Received\tName\tEmail\tPhone\tMessage'} /></label>
      <label>Or choose a CSV file<input type="file" accept=".csv,text/csv,.tsv,text/tab-separated-values" onChange={async (e) => { const f = e.target.files?.[0]; if (f && f.size < 5e6) read(await f.text()) }} /></label>
      {text.trim() && !rows?.length && <p className="note-bad">Couldn’t find leads. Include the header row (Date Received, Name, Email…).</p>}
      {!!rows?.length && (
        <div>
          <p><b>{rows.length} leads found.</b> {spam ? `${spam} look like spam and will be marked “Looks like spam” for you to check.` : ''}{noDate ? ` ${noDate} have no date and will use today.` : ''}</p>
          <div className="mt-2 overflow-x-auto"><table className="table"><thead><tr><th>Date</th><th>Name</th><th>Email</th><th>Phone</th><th>Other columns</th></tr></thead>
            <tbody>{rows.slice(0, 8).map((l, i) => <tr key={i} className={l.spamGuess ? 'bg-amber-bg/40' : ''}><td className="whitespace-nowrap text-muted">{l.receivedAt ? leadDay(l.receivedAt) : '—'}</td><td>{l.name || '—'}</td><td>{l.email || '—'}</td><td>{l.phone || '—'}</td><td className="text-muted">{Object.keys(l.fields).join(', ') || '—'}</td></tr>)}</tbody></table></div>
          {rows.length > 8 && <p className="sm mt-1">…and {rows.length - 8} more.</p>}
        </div>
      )}
      <div className="flex gap-2"><Go n={rows?.length ?? 0} /><Link href={back} className="btn">Cancel</Link></div>
    </form>
  )
}
function Go({ n }: { n: number }) {
  const { pending } = useFormStatus()
  return <button className="btn btn-primary" disabled={!n || pending}>{pending ? 'Importing…' : n ? `Import ${n} leads` : 'Import'}</button>
}
