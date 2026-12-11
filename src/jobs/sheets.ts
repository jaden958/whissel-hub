// Google Sheets → content_items: brings in the SEO deliverables from each client's Progress Sheet.
// The master sheet (SHEETS_MASTER_ID, Mark's Progress Sheets) lists every client with a link to their sheet on its
// "Progress Sheet" tab. Each client sheet has one tab per deliverable type (Blog Posting, Location Pages, ...).
// Never reads tabs that hold logins (Backlink Submission, Citation Builder, ...): only the deliverable tabs below.
// GBP posts (the sideways GMB Calendar tabs) aren't read yet.
import { getJson, dayIn, type Client } from './common'
import { googleToken } from './google'

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly'
const LIVE = ['published', 'optimized']
const API = 'https://sheets.googleapis.com/v4/spreadsheets'

// tab name → deliverable type. Checked in order; tabs that match nothing are skipped.
const TABS: [RegExp, string][] = [
  [/gmb|backlink|citation|bookmark|schema|technical|audit|docs?\b|kpi|speed|stacking|competitor|redirect|optimi[sz]ation suggestion|keywords from|faq|copy of|directories|password/i, ''],
  [/blog/i, 'blog'], [/toronto|area/i, 'area'], [/owner|buyer/i, 'owner'], [/rental/i, 'rental'], [/experience/i, 'experience'],
  [/benefit/i, 'benefit'], [/industr/i, 'industry'], [/collection/i, 'collection'], [/product/i, 'product'], [/location/i, 'location'], [/service/i, 'service'],
]
export const kindOfTab = (title: string) => TABS.find(([re]) => re.test(title))?.[1] ?? ''

// the sheets' status words → the hub's statuses
const STATUS: [RegExp, string][] = [
  [/^to.?do$/i, 'planned'], [/need(s)? image/i, 'needs_image'], [/need(s)? adjust/i, 'changes_requested'], [/need(s)? review|internal review/i, 'internal_qa'],
  [/final qa/i, 'final_qa'], [/client.?s? review|need(s)? approval/i, 'client_review'], [/^approved/i, 'approved'], [/schedul/i, 'scheduled'],
  [/optimi[sz]ed/i, 'optimized'], [/implemented|posted|index|for optimi[sz]ation/i, 'published'],
  [/need(s)? to create|keyword strategy|create content/i, 'planned'],
]
export const statusOf = (s: string) => STATUS.find(([re]) => re.test(s.trim()))?.[1]

export function indexOf(s: string) {
  const v = s.trim().toLowerCase()
  if (!v || /^to.?do$/.test(v)) return 'unknown'
  if (/quota/.test(v)) return 'quota_exceeded'
  if (/request/.test(v)) return 'pending'
  if (/not|noindex|404|redirect/.test(v)) return 'not_indexed'
  if (/index/.test(v)) return 'indexed'
  return 'unknown'
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
// "November", "Janurary", "Month 3 - November", "July - Month 2", "SEPT 2025" → [month 0-11, year or null]
export function monthOf(s: string): [number, number | null] | null {
  const m = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+(20\d\d))?/i.exec(s)
  return m ? [MONTHS.indexOf(m[1].toLowerCase()), m[2] ? Number(m[2]) : null] : null
}

// what each column is for, from its header
type Role = 'month' | 'status' | 'refresh' | 'index' | 'live' | 'keyword' | 'title' | 'category' | 'backup'
function roleOf(h: string): Role | null {
  const v = h.trim().toLowerCase()
  if (!v) return null
  if (/refresh/.test(v)) return 'refresh'
  if (/index/.test(v)) return 'index'
  if (/status/.test(v)) return 'status'
  if (/^month/.test(v)) return 'month'
  if (/live (url|link)/.test(v)) return 'live'
  if (/main page|^categor/.test(v)) return 'category'
  if (/back.?up/.test(v)) return 'backup' // the doc link; newer rows often have the title only here
  if (/keyword|^cities$|^locations?$|^area$|^services?$|url structure|^topic$/.test(v)) return 'keyword'
  if (/sub-page|topic|title|blog post|content$|^content\b|^page content/.test(v) && !/back.?up/.test(v)) return 'title'
  return null
}

/* eslint-disable @typescript-eslint/no-explicit-any -- Sheets grid JSON is loosely typed */
type Cell = { text: string; link?: string }
export type Row = { kind: string; tab: string; key: string; status: string; rawStatus: string; period: string | null; category: string | null; keyword: string | null; title: string | null
  docUrl: string | null; liveUrl: string | null; indexStatus: string; refreshStatus: string | null }

const linkOf = (v: any): string | undefined =>
  v?.hyperlink ?? v?.textFormatRuns?.find((r: any) => r.format?.link?.uri)?.format.link.uri ?? v?.chipRuns?.find((c: any) => c.chip?.richLinkProperties?.uri)?.chip.richLinkProperties.uri
const cellsOf = (row: any): Cell[] => (row?.values ?? []).map((v: any) => ({ text: String(v?.formattedValue ?? '').trim(), link: linkOf(v) }))
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const iso = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, '0')}-01`

// One tab → deliverable rows. Month and category cells are often merged over a group of rows, so they carry down.
// Months carry no year in most sheets, so years come from row order (see the end of readTab).
export function readTab(tab: string, kind: string, rows: any[]): Row[] {
  const grid = rows.map(cellsOf)
  const h = grid.slice(0, 8).findIndex((r) => r.filter((c) => roleOf(c.text)).length >= 3)
  if (h < 0) return []
  const roles = grid[h].map((c) => roleOf(c.text))
  // with no keyword or title column, "Main Page" is the page itself, not a group heading
  if (!roles.some((r) => r === 'keyword' || r === 'title')) roles.forEach((r, i) => { if (r === 'category') roles[i] = 'keyword' })
  // headers that don't say (a stray "l" or a blank): find the month and title columns from what's in them
  const body = grid.slice(h + 1), width = Math.max(0, ...grid.map((r) => r.length))
  const free = (i: number) => !roles[i] && i < width
  const countIn = (i: number, test: (t: string) => boolean) => body.filter((r) => r[i] && test(r[i].text)).length
  if (!roles.includes('month')) {
    const i = [...Array(width).keys()].find((i) => free(i) && countIn(i, (t) => /^\s*(month\s*\d+\s*)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(t)) >= 3)
    if (i != null) roles[i] = 'month'
  }
  if (!roles.some((r) => r === 'keyword' || r === 'title')) {
    const best = [...Array(width).keys()].filter(free).map((i) => [i, countIn(i, (t) => t.length >= 12 && !/^https?:|^(true|false)$/i.test(t))]).sort((a, b) => b[1] - a[1])[0]
    if (best && best[1] >= 3) roles[best[0]] = 'title'
  }
  const first = (r: Cell[], role: Role) => r.find((c, i) => roles[i] === role && c.text)
  const out: (Row & { month: [number, number | null] | null })[] = []
  const seen = new Map<string, number>()
  // each month column carries down on its own; the leftmost one wins (it's usually the merged group label)
  const monthCols = roles.flatMap((r, i) => (r === 'month' ? [i] : [])), lastByCol = new Map<number, Cell>()
  let lastCategory: Cell | undefined
  for (const r of body) {
    const keyword = first(r, 'keyword'), statusCell = first(r, 'status'), backup = first(r, 'backup')
    // newer rows often leave the title column empty and have the title (linked to the doc) only under "Back up Files"
    const ownTitle = first(r, 'title'), titleCell = ownTitle ?? (keyword ? undefined : backup)
    const text = titleCell?.text || keyword?.text
    const hasMonth = monthCols.some((i) => r[i] && monthOf(r[i].text))
    // a gap row (no item, no month) ends the merged month and category above it
    if (!text && !hasMonth) { lastByCol.clear(); lastCategory = undefined; continue }
    for (const i of monthCols) if (r[i] && monthOf(r[i].text)) lastByCol.set(i, r[i])
    const lastMonth = monthCols.map((i) => lastByCol.get(i)).find(Boolean)
    lastCategory = first(r, 'category') ?? lastCategory
    if (!text || /^(month|post)\s*#?\d+$/i.test(text)) continue // a month heading on its own row, or a section heading
    const rawStatus = statusCell?.text ?? ''
    let status = statusOf(rawStatus) ?? (rawStatus ? 'planned' : first(r, 'live')?.text ? 'published' : 'planned')
    const live = r.find((c, i) => roles[i] === 'live' && (c.link || /^(https?:\/\/|[\w-]+\.\w{2,}\/)/i.test(c.text)))
    const liveUrl = live ? (live.link ?? (live.text.startsWith('http') ? live.text : `https://${live.text}`)) : null
    if (status === 'published' && !liveUrl && /^to.?do$/i.test(rawStatus)) status = 'planned'
    const refresh = first(r, 'refresh')?.text ?? ''
    const monthCell = lastMonth
    const base = `${kind}|${norm(keyword?.text ?? '')}|${norm(titleCell?.text ?? '')}` // not the month: a moved month updates, not duplicates
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    out.push({
      kind, tab, key: `${norm(tab)}|${base}${n > 1 ? `|${n}` : ''}`, status, rawStatus, period: null, month: monthCell ? monthOf(monthCell.text) : null,
      category: lastCategory?.text || null, keyword: keyword?.text || null, title: titleCell?.text || backup?.text || null, docUrl: titleCell?.link ?? keyword?.link ?? backup?.link ?? null, liveUrl,
      indexStatus: indexOf(first(r, 'index')?.text ?? ''), refreshStatus: /optimi[sz]ed/i.test(refresh) ? 'Optimized' : /implemented/i.test(refresh) ? 'Implemented' : null,
    })
  }
  // years: lay the tab out in order (each row takes the year closest to the row above), then place that timeline as
  // late as it can go while published work is no later than next month and other started work no more than 3 months
  // ahead. A tab with only planned work starts with last month. A month written with its year fixes the timeline.
  const [ty, tm] = dayIn(0).split('-').map(Number), now = ty * 12 + (tm - 1)
  const dated = out.map((r, i) => (r.month ? i : -1)).filter((i) => i >= 0)
  if (dated.length) {
    const rel = new Map<number, number>()
    let at = out[dated[0]].month![0]
    for (const i of dated) { const m = out[i].month!; at = Math.round((at - m[0]) / 12) * 12 + m[0]; rel.set(i, at) }
    const fixed = dated.find((i) => out[i].month![1])
    let shift: number
    if (fixed != null) shift = out[fixed].month![1]! * 12 + out[fixed].month![0] - rel.get(fixed)!
    else {
      const caps = dated.flatMap((i) => (LIVE.includes(out[i].status) ? [now + 1 - rel.get(i)!] : out[i].status !== 'planned' ? [now + 3 - rel.get(i)!] : []))
      shift = caps.length ? Math.floor(Math.min(...caps) / 12) * 12 : Math.ceil((now - 1 - rel.get(dated[0])!) / 12) * 12
      // a few mistyped statuses (next month's drafts marked "Optimized") mustn't push a whole tab back a year:
      // allow up to 5% of the started rows to break the rule
      const allowed = Math.floor(caps.length * 0.05)
      while (caps.length && caps.filter((c) => c < shift + 12).length <= allowed) shift += 12
    }
    for (const i of dated) { const v = rel.get(i)! + shift; out[i].period = iso(Math.floor(v / 12), v % 12) }
  }
  return out.map(({ month: _m, ...r }) => r) // eslint-disable-line @typescript-eslint/no-unused-vars
}

async function grid(id: string, ranges: string[], token: string) {
  const q = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&')
  const fields = 'sheets(properties(title),data(rowData(values(formattedValue,hyperlink,textFormatRuns(format(link(uri))),chipRuns(chip(richLinkProperties(uri)))))))'
  return getJson<{ sheets: { properties: { title: string }; data?: { rowData?: any[] }[] }[] }>(
    `${API}/${id}?includeGridData=true&fields=${encodeURIComponent(fields)}&${q}`, { headers: { authorization: `Bearer ${token}` } })
}

// client name as written in the master sheet → its Progress Sheet id
export async function clientSheets(): Promise<{ name: string; id: string }[]> {
  const master = process.env.SHEETS_MASTER_ID
  if (!master) throw new Error('SHEETS_MASTER_ID isn’t set in .env')
  const token = await googleToken(SCOPE)
  const g = await grid(master, [`'Progress Sheet'!A1:C200`], token)
  const out: { name: string; id: string }[] = []
  for (const row of g.sheets[0]?.data?.[0]?.rowData ?? []) {
    const [name, link] = cellsOf(row)
    const id = /spreadsheets\/d\/([\w-]+)/.exec(link?.link ?? link?.text ?? '')?.[1]
    if (name?.text && id && id !== master) out.push({ name: name.text, id })
  }
  return out
}

export async function readClientSheet(id: string) {
  const token = await googleToken(SCOPE)
  const meta = await getJson<{ properties: { title: string }; sheets: { properties: { title: string } }[] }>(
    `${API}/${id}?fields=properties.title,sheets.properties.title`, { headers: { authorization: `Bearer ${token}` } })
  const tabs = meta.sheets.map((s) => s.properties.title).filter((t) => kindOfTab(t))
  const skipped = meta.sheets.map((s) => s.properties.title).filter((t) => !kindOfTab(t))
  if (!tabs.length) return { title: meta.properties.title, rows: [] as Row[], skipped }
  const g = await grid(id, tabs.map((t) => `'${t.replace(/'/g, "''")}'!A1:Z500`), token)
  const rows = g.sheets.flatMap((s) => readTab(s.properties.title, kindOfTab(s.properties.title), s.data?.[0]?.rowData ?? []))
  return { title: meta.properties.title, rows, skipped }
}

// "Axis Theraphy" → Axis Therapy & Performance: the first 6 letters must match exactly one hub client
export function matchClient(name: string, list: Client[]): Client | undefined {
  const k = (s: string) => s.toLowerCase().replace(/\b(ws|the)\b/g, '').replace(/[^a-z0-9]/g, '')
  const want = k(name)
  if (!want) return undefined
  const exact = list.filter((c) => k(c.name) === want)
  if (exact.length === 1) return exact[0]
  const p = want.slice(0, 6), hits = list.filter((c) => k(c.name).startsWith(p))
  return hits.length === 1 ? hits[0] : undefined
}
