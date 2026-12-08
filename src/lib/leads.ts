// Lead tracker words and helpers. Safe to use on the server and in the browser.
export const LEAD_STATUS = [['new', 'New'], ['contacted', 'Contacted'], ['booked', 'Booked'], ['won', 'Won'], ['lost', 'Lost'], ['spam', 'Spam']] as const
export const LEAD_STATUS_PILL: Record<string, string> = { new: 'pill-orange', contacted: 'pill-blue', booked: 'pill-green', won: 'pill-green', lost: '', spam: 'pill-red' }
export const LEAD_SOURCE: Record<string, string> = { website: 'Website form', meta: 'Meta lead ad', google: 'Google lead form', tiktok: 'TikTok', call: 'Phone call', other: 'Other' }
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// a calendar month as a time range, from Toronto midnight to Toronto midnight
export function monthRange(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  const at = (yy: number, mm: number) => { const d = new Date(Date.UTC(yy, mm - 1, 1, 12)); const off = new Date(d.toLocaleString('en-US', { timeZone: 'America/Toronto' })).getTime() - new Date(d.toLocaleString('en-US', { timeZone: 'UTC' })).getTime(); return new Date(Date.UTC(yy, mm - 1, 1) - off) }
  return [at(y, m), m === 12 ? at(y + 1, 1) : at(y, m + 1)] as const
}
export const leadDay = (d: Date | string) => new Date(d).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Toronto' })

type L = { name?: string | null; message?: string | null; fields?: Record<string, string> }
// a first guess at spam: random-looking names, or pitches for SEO, reviews, crypto…; the team confirms
export function leadLooksSpam(l: L) {
  const vals = [l.name, ...Object.values(l.fields ?? {})], text = `${l.name || ''} ${l.message || ''} ${Object.values(l.fields ?? {}).join(' ')}`.toLowerCase()
  if (vals.some((s) => s && s.length >= 12 && !/\s/.test(s) && /[a-z][A-Z].*[a-z][A-Z]/.test(s))) return true
  return /\b(seo|backlinks?|rank(ing)? (on|higher)|google reviews?|whatsapp|crypto|guest post|web ?design services|clipping|video edit(ing|s)? help|marketing agency|chatgpt|ai search)\b/.test(text) && !/\bquote\b/.test(text)
}

// rows pasted from the Google Sheet (tab-separated) or a CSV file
export function parseTable(text: string) {
  const first = text.split('\n')[0] ?? '', sep = text.includes('\t') && (!text.includes(',') || first.split('\t').length > first.split(',').length) ? '\t' : ','
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += ch; continue }
    if (ch === '"' && cell === '') q = true
    else if (ch === sep) { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += ch
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}

export type ImportLead = { name: string | null; email: string | null; phone: string | null; message: string | null; campaign: string | null; source: string; receivedAt: string | null; fields: Record<string, string>; spamGuess: boolean }
const COL: Record<string, RegExp> = { date: /^(date|date received|received|submitted|created|timestamp)/i, name: /^(name|full name|your name|contact)$/i, email: /e-?mail/i, phone: /phone|tel|mobile|cell/i, message: /^(message|comments?|details|inquiry|enquiry|notes?)$/i, campaign: /campaign/i, source: /^source$/i }
// header row → our columns; anything else is kept under its own name
export function leadsFromTable(rows: string[][]): ImportLead[] {
  if (rows.length < 2) return []
  const head = rows[0].map((h) => h.trim()), map: Record<string, number> = {}
  head.forEach((h, i) => { for (const [k, re] of Object.entries(COL)) if (map[k] == null && re.test(h)) { map[k] = i; break } })
  return rows.slice(1).map((r) => {
    const get = (k: string) => (map[k] != null ? (r[map[k]] || '').trim() : ''), fields: Record<string, string> = {}
    head.forEach((h, i) => { if (h && !Object.values(map).includes(i) && (r[i] || '').trim()) fields[h] = r[i].trim().slice(0, 500) })
    const d = get('date'), md = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/)
    const when = md ? new Date(Date.UTC(md[3].length === 2 ? 2000 + Number(md[3]) : Number(md[3]), Number(md[1]) - 1, Number(md[2]), 17)) : d ? new Date(d) : null
    const src = get('source').toLowerCase()
    const lead = { name: get('name') || null, email: get('email') || null, phone: get('phone') || null, message: get('message') || null, campaign: get('campaign') || null, fields,
      source: src in LEAD_SOURCE ? src : 'website', receivedAt: when && !isNaN(when.getTime()) ? when.toISOString() : null }
    return { ...lead, spamGuess: leadLooksSpam(lead) }
  }).filter((l) => l.name || l.email || l.phone || l.message)
}
// a stable id for an imported row, so importing the same sheet twice adds nothing
export const importHash = (l: ImportLead) => { let h = 2166136261; for (const ch of `${l.receivedAt}|${l.email}|${l.name}|${(l.message || '').slice(0, 80)}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) } return `import:${(h >>> 0).toString(36)}` }
