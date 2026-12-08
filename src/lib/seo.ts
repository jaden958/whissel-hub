// SEO Hub words, statuses and month helpers. Safe to use on the server and in the browser.
import { KIND_LABEL, SEO_KINDS } from './format'
import type { ContentType } from '@/db/schema'

// the two internal QA stages, named after who does them; Jaden's is the last check before the client
export const QA1_NAME = 'Mark', QA2_NAME = 'Jaden'
export const QA1 = `${QA1_NAME} - QA`, QA2 = `${QA2_NAME} - QA`

export const STATUSES = ['planned', 'drafting', 'needs_image', 'internal_qa', 'final_qa', 'qa_failed', 'client_review', 'changes_requested', 'approved', 'scheduled', 'published', 'optimized'] as const
export type Status = (typeof STATUSES)[number]
export const STATUS_LABEL: Record<string, string> = {
  planned: 'Planned', drafting: 'Drafting', needs_image: 'Needs image', internal_qa: QA1, final_qa: QA2, qa_failed: 'QA failed', client_review: 'With client',
  changes_requested: 'Changes requested', approved: 'Approved', scheduled: 'Scheduled', published: 'Published', optimized: 'Optimized',
}
export const STATUS_PILL: Record<string, string> = {
  planned: '', drafting: '', needs_image: 'pill-amber', internal_qa: 'pill-orange', final_qa: 'pill-orange', qa_failed: 'pill-red', client_review: 'pill-blue',
  changes_requested: 'pill-red', approved: 'pill-green', scheduled: 'pill-blue', published: 'pill-green', optimized: 'pill-green',
}
export const LIVE = ['published', 'optimized']
export const DRAFT = ['drafting', 'needs_image', 'qa_failed', 'changes_requested']
export const INQA = ['internal_qa', 'final_qa', 'client_review', 'approved', 'scheduled']
export const PLAN_OPEN = ['planned', 'drafting', 'needs_image'] // not really started, so it can move to another month

export const INDEX_LABEL: Record<string, string> = { unknown: 'Not checked', pending: 'Pending', indexed: 'Indexed', not_indexed: 'Not indexed', quota_exceeded: 'Quota exceeded' }
export const INDEX_PILL: Record<string, string> = { indexed: 'pill-green', not_indexed: 'pill-red', quota_exceeded: 'pill-red', pending: 'pill-amber' }

// what the team can do by hand from each status (QA and client decisions have their own forms)
export const STAFF_MOVES: Record<string, [Status, string][]> = {
  planned: [['drafting', 'Start drafting'], ['internal_qa', `Send to ${QA1}`]],
  drafting: [['internal_qa', `Send to ${QA1}`], ['needs_image', 'Needs an image']],
  needs_image: [['internal_qa', `Send to ${QA1}`], ['drafting', 'Back to drafting']],
  internal_qa: [['drafting', 'Pull back to drafting']],
  final_qa: [['drafting', 'Pull back to drafting']],
  qa_failed: [['internal_qa', `Fixed: send to ${QA1} again`], ['drafting', 'Back to drafting']],
  client_review: [],
  changes_requested: [['internal_qa', `Revised: send to ${QA1}`], ['drafting', 'Back to drafting']],
  approved: [['scheduled', 'Mark scheduled'], ['published', 'Mark published']],
  scheduled: [['published', 'Mark published']],
  published: [['optimized', 'Mark optimized']],
  optimized: [],
}

// the progress line on an item: one step per stage
export const STEPS = [['planned', 'Planned'], ['writing', 'Writing'], ['internal_qa', QA1], ['final_qa', QA2], ['client', 'Client'], ['approved', 'Approved'], ['live', 'Live']] as const
export const stepOf = (s: string) => ({ planned: 'planned', drafting: 'writing', needs_image: 'writing', qa_failed: 'writing', changes_requested: 'writing', internal_qa: 'internal_qa', final_qa: 'final_qa', client_review: 'client', approved: 'approved', scheduled: 'approved', published: 'live', optimized: 'live' })[s] ?? 'planned'

// the pipeline strip on a client's overview
export const TEAM_STAGES: [string, string, string[]][] = [['planned', 'Planned', ['planned']], ['writing', 'Writing', ['drafting', 'needs_image']], ['qa', QA1, ['internal_qa']], ['final', QA2, ['final_qa']],
  ['fix', 'Fixing', ['qa_failed', 'changes_requested']], ['client', 'With client', ['client_review']], ['approved', 'Approved', ['approved', 'scheduled']], ['live', 'Live', ['published', 'optimized']]]

// address paths for each content type: /seo/clients/k1speed/blogs
export const KIND_PATH: Record<string, string> = { blog: 'blogs', location: 'locations', service: 'services', experience: 'experiences', industry: 'industries', benefit: 'benefits', product: 'products', collection: 'collections', rental: 'rentals', owner: 'owners', area: 'areas', gbp: 'gbp', ad: 'ads', landing: 'landing-pages', video: 'videos', graphic: 'graphics' }
export const PATH_KIND: Record<string, string> = Object.fromEntries(Object.entries(KIND_PATH).map(([k, p]) => [p, k]))
const oneOf = (label: string) => { const s = label.replace(/s$/, ''); return /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s }

export type SeoType = { kind: string; label: string; one: string; short: string; target: number }
// a client's SEO content types, in their order, with their own names and monthly targets
export function seoTypes(client: { contentTypes: ContentType[] }): SeoType[] {
  return client.contentTypes.filter((t) => SEO_KINDS.includes(t.kind)).map((t) => {
    const label = t.label?.trim() || KIND_LABEL[t.kind] || t.kind
    return { kind: t.kind, label, one: oneOf(label), short: label.split(' ')[0], target: t.target ?? 0 }
  })
}
export const typeLabel = (client: { contentTypes: ContentType[] }, kind: string) => seoTypes(client).find((t) => t.kind === kind)?.label ?? KIND_LABEL[kind] ?? kind
export const typeOne = (client: { contentTypes: ContentType[] }, kind: string) => oneOf(typeLabel(client, kind))
export const cap = (t: string) => t.replace(/^./, (x) => x.toUpperCase())

type Named = { kind: string; slot: number | null; period: string | null; keyword: string | null; title: string | null }
export const itemName = (i: Named) => (i.kind === 'gbp' ? `GBP post #${i.slot ?? '?'} · ${monthLabel(i.period)}` : i.keyword || i.title || 'Untitled')

// ── months: periods are the first day of a month, 'YYYY-MM-01'
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const pad = (n: number) => String(n).padStart(2, '0')
// today's date in Toronto, where the team works
export const torontoDay = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'America/Toronto' })
export const thisMonth = () => `${torontoDay().slice(0, 7)}-01`
export const addMonths = (p: string, n: number) => { let y = +p.slice(0, 4), m = +p.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return `${y}-${pad(m + 1)}-01` }
export const isPeriod = (p: string | null | undefined): p is string => !!p && /^\d{4}-\d{2}/.test(p)
export const monthLabel = (p: string | null | undefined) => (isPeriod(p) ? `${MN[+p.slice(5, 7) - 1]} ${p.slice(0, 4)}` : 'Backlog')
export const toPeriod = (v: string | null | undefined) => (v && /^\d{4}-\d{2}/.test(v) ? `${v.slice(0, 7)}-01` : null)
export const mParam = (p: string) => p.slice(0, 7)

// the day a piece goes (or went) live: its planned date, or the day it was published
export const dayOf = (i: { publishDate: string | null; status: string; publishedAt: Date | null }) =>
  i.publishDate || (LIVE.includes(i.status) && i.publishedAt ? torontoDay(i.publishedAt) : null)

// weekdays of a month, from today on if it's this month, spread evenly over n items
export function spreadDays(month: string, n: number) {
  const y = +month.slice(0, 4), mo = +month.slice(5, 7) - 1, days = new Date(y, mo + 1, 0).getDate(), today = torontoDay()
  let weekdays: string[] = []
  for (let d = 1; d <= days; d++) { const dt = new Date(y, mo, d); if (dt.getDay() % 6) weekdays.push(`${y}-${pad(mo + 1)}-${pad(d)}`) }
  const ahead = weekdays.filter((d) => d >= today); if (ahead.length) weekdays = ahead
  return Array.from({ length: n }, (_, k) => weekdays[Math.min(weekdays.length - 1, Math.floor(((k + 0.5) * weekdays.length) / n))])
}

export const words = (t: string | null | undefined) => (t ? t.trim().split(/\s+/).filter(Boolean).length : 0)
export const pageKeyOf = (u: string | null | undefined) => String(u || '').split('#')[0].split('?')[0].replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '').toLowerCase()
export const when = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Toronto' }) : ''
export const personName = (p: { name: string | null; email: string } | null | undefined) => (p ? p.name?.trim() || p.email.split('@')[0] : '')

// "keyword | title" or "keyword<TAB>title", one per line; blank lines and repeats ignored
export const normKw = (x: string | null | undefined) => String(x || '').toLowerCase().replace(/\s+/g, ' ').trim()
export function parsePlanLines(text: string) {
  const seen = new Set<string>(), out: { keyword: string; title: string | null }[] = []
  for (const line of String(text || '').split(/\r?\n/)) {
    const [kw, ...rest] = line.split(/\t|\s\|\s|\|/).map((x) => x.trim())
    if (!kw || seen.has(normKw(kw))) continue
    seen.add(normKw(kw)); out.push({ keyword: kw.slice(0, 200), title: rest.join(' ').trim().slice(0, 200) || null })
  }
  return out
}
