// Sample data for local development: the client list, team logins, pipeline, onboarding and made-up numbers.
// Run with `pnpm db:seed` on an empty database (it refuses to run if clients already exist).
// Never run against the live database: the numbers are invented.
import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as s from '../src/db/schema'

type SeedClient = {
  slug: string; name: string; website: string | null; logo: string | null; types: { kind: string; target?: number | null }[]
  gsc: string | null; ga4: string | null; ai: string | null; gads: string | null; meta: string | null; tt: string | null; drive: string | null
  seoAppr: boolean | null; mktAppr: boolean | null; report: boolean | null; tier: 'low' | 'mid' | 'high' | null; stage: string | null
}
type SeedDeal = { name: string; website: string | null; contact_name: string | null; contact_email: string | null; services: string[]; tier: 'low' | 'mid' | 'high' | null
  stage: 'prospect' | 'pitched' | 'onboarding' | 'active' | 'lost'; pitched_on: string | null; signed_on: string | null; onboarded_on: string | null; lost_on: string | null; lost_reason: string | null; notes: string | null }
type SeedStep = { section: string; title: string; details: string | null; owner: 'team' | 'client'; due: string | null; sort: number; answer: string | null; done_at: string | null }

const data = JSON.parse(readFileSync(new URL('./seed-data.json', import.meta.url), 'utf8')) as { clients: SeedClient[]; deals: SeedDeal[]; onboarding: SeedStep[] }
const MKT = ['ad', 'landing', 'video', 'graphic']
const sql = postgres(process.env.DATABASE_URL!, { max: 1 })
const db = drizzle(sql, { schema: s })

// small repeatable random numbers so every seed looks the same
let seed = 42
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
const iso = (d: Date) => d.toISOString().slice(0, 10)

async function main() {
  const existing = await db.select({ id: s.clients.id }).from(s.clients).limit(1)
  if (existing.length) { console.log('Clients already exist: not seeding.'); return }

  const team = await db.insert(s.users).values([
    { name: 'Jaden', email: 'jaden@whisselstrategies.com', agencyRole: 'admin', finalReviewer: true, emailVerified: new Date() },
    { name: 'Mark', email: 'mark@whisselstrategies.com', agencyRole: 'team', firstReviewer: true, emailVerified: new Date() },
    { name: 'Diego', email: 'diego@whisselstrategies.com', agencyRole: 'team', marketingReviewer: true, emailVerified: new Date() },
    { name: 'Alex', email: 'alex@whisselstrategies.com', agencyRole: 'team', emailVerified: new Date() },
  ]).returning()
  const [jaden, mark] = team

  const today = new Date()
  for (const c of data.clients) {
    const [row] = await db.insert(s.clients).values({
      slug: c.slug, name: c.name, website: c.website, logoUrl: c.logo, contentTypes: c.types.map((t) => ({ kind: t.kind, ...(t.target ? { target: t.target } : {}) })),
      seoClientApproval: c.seoAppr !== false, marketingClientApproval: c.mktAppr !== false, reportInPortal: !!c.report,
      gscSite: c.gsc, ga4Property: c.ga4, aiclicksDomain: c.ai, googleAdsCustomer: c.gads, metaAdAccount: c.meta, tiktokAdvertiserId: c.tt, driveFolderId: c.drive,
      analyticsSyncedAt: c.gsc ? today : null, adsSyncedAt: c.gads || c.meta ? today : null,
    }).returning()

    const stage = (c.stage === 'onboarding' ? 'onboarding' : 'active') as 'onboarding' | 'active'
    const services = [c.types.some((t) => !MKT.includes(t.kind)) && 'seo', c.types.some((t) => MKT.includes(t.kind)) && 'marketing'].filter(Boolean) as string[]
    await db.insert(s.pipelineDeals).values({ name: c.name, website: c.website, services, tier: c.tier, stage, clientId: row.id, ownerId: jaden.id,
      signedOn: stage === 'onboarding' ? iso(new Date(today.getTime() - 6 * 864e5)) : null, onboardedOn: stage === 'active' ? iso(new Date(today.getTime() - (30 + Math.floor(rnd() * 300)) * 864e5)) : null })

    if (stage === 'onboarding') {
      await db.insert(s.onboardingSteps).values(data.onboarding.map((x) => ({ clientId: row.id, section: x.section, title: x.title, details: x.details, owner: x.owner,
        due: x.due, sort: x.sort, answer: x.answer, answeredAt: x.answer ? new Date(x.done_at || today) : null, doneAt: x.done_at ? new Date(x.done_at) : null,
        assigneeId: x.owner === 'team' ? (x.sort % 20 ? mark.id : jaden.id) : null })))
    }

    // deliverables: last month (mostly live), this month (in progress), next month (being written)
    await seedDeliverables(row, c.types, team)

    // 56 days of made-up numbers
    const days = Array.from({ length: 56 }, (_, i) => iso(new Date(today.getTime() - (i + 1) * 864e5)))
    if (c.gsc) {
      const base = 10 + rnd() * 60
      await db.insert(s.analyticsDaily).values(days.map((day, i) => ({ clientId: row.id, day, clicks: Math.round(base * (0.8 + rnd() * 0.4) * (i < 28 ? 1.08 : 1)), impressions: Math.round(base * 30 * (0.8 + rnd() * 0.4)),
        position: Number((12 + rnd() * 10).toFixed(1)), organicSessions: c.ga4 ? Math.round(base * 1.4 * (0.8 + rnd() * 0.4)) : null, organicKeyEvents: c.ga4 ? Math.round(rnd() * 4) : null, aiVisibility: c.ai ? Number((15 + rnd() * 20).toFixed(1)) : null })))
    }
    for (const [platform, linked] of [['google', c.gads], ['meta', c.meta]] as const) {
      if (!linked) continue
      const spend = 20 + rnd() * 60, ads = 2 + Math.floor(rnd() * 8)
      await db.insert(s.adMetricsDaily).values(days.map((day) => ({ clientId: row.id, platform, day, spend: Number((spend * (0.7 + rnd() * 0.6)).toFixed(2)), impressions: Math.round(spend * 90 * (0.7 + rnd() * 0.6)),
        clicks: Math.round(spend * 1.6 * (0.7 + rnd() * 0.6)), conversions: Number((rnd() * 3).toFixed(1)), conversionValue: 0, activeAds: ads })))
    }
  }

  // prospects, pitches and lost deals that aren't clients
  await db.insert(s.pipelineDeals).values(data.deals.map((d) => ({ name: d.name, website: d.website, contactName: d.contact_name, contactEmail: d.contact_email, services: d.services, tier: d.tier, stage: d.stage,
    pitchedOn: d.pitched_on, signedOn: d.signed_on, onboardedOn: d.onboarded_on, lostOn: d.lost_on, lostReason: d.lost_reason, notes: d.notes, ownerId: jaden.id })))

  // a sample client login on one account
  const [client] = await db.insert(s.users).values({ name: 'Sam Lee', email: 'sam@example.com', emailVerified: new Date() }).returning()
  const k1 = await db.query.clients.findFirst({ where: (t, { eq }) => eq(t.slug, 'k1speed') })
  if (k1) await db.insert(s.clientMembers).values({ clientId: k1.id, userId: client.id, role: 'approver' })

  await seedTasks(team)
  await seedStrategy(team)
  console.log(`Seeded ${data.clients.length} clients, ${data.deals.length} other pipeline deals and ${team.length + 1} logins.`)
}


// ───────────────────────────── SEO Hub sample deliverables, QA history, tasks and strategy
type User = typeof s.users.$inferSelect
type Client = typeof s.clients.$inferSelect
const pick = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)]
const monthOf = (n: number) => { const d = new Date(); return iso(new Date(d.getFullYear(), d.getMonth() + n, 1)) }
const dayIn = (m: string, k: number, n: number) => { const y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1, last = new Date(y, mo + 1, 0).getDate(); return iso(new Date(y, mo, Math.max(1, Math.min(last, Math.round(((k + 0.5) / n) * last))))) }
const slugify = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const CITIES = ['Mississauga', 'Vaughan', 'Oakville', 'Burlington', 'Markham', 'Brampton', 'Richmond Hill', 'Pickering', 'Hamilton', 'Etobicoke', 'Scarborough', 'North York']
const TOPICS: Record<string, string[]> = {
  blog: ['how to choose the right {s}', '{s} cost guide', 'questions to ask before hiring {s}', 'signs you need {s}', '{s} checklist for homeowners', 'common {s} mistakes', 'what to expect from {s}', '{s} tips for winter', 'is {s} worth it', 'best time of year for {s}', '{s} vs doing it yourself', 'how long does {s} take', 'first-timer guide to {s}', 'top questions about {s}', '{s} budget planning'],
  location: ['{s} {c}'], service: ['emergency {s}', 'commercial {s}', 'residential {s}', '{s} maintenance', '{s} installation', '{s} repair', '{s} inspection'],
  experience: ['birthday parties', 'corporate team building', 'date night ideas', 'school groups', 'holiday parties', 'bachelor parties'],
  industry: ['{s} for restaurants', '{s} for law firms', '{s} for dentists', '{s} for real estate', '{s} for contractors'],
  benefit: ['{s} for back pain', '{s} for posture', '{s} after surgery', '{s} for athletes'],
  product: ['{s} kit', 'premium {s}', '{s} starter pack', 'pro {s}'], collection: ['{s} collection', 'new {s} arrivals', '{s} bestsellers'],
  rental: ['lakefront {s}', 'family {s}', 'pet-friendly {s}', 'winter {s}'], owner: ['selling your {s}', '{s} management fees', 'buying a {s}'], area: ['{s} in {c}'],
}
const SERVICE: Record<string, string> = { k1speed: 'indoor go-karting', 'galaxy-plumbing': 'plumbing', 'cottage-vacations': 'cottage rental', 'axis-therapy': 'physiotherapy', 'pro-north-medical': 'medical supplies', 'motiv-pilates': 'pilates', 'legacy-garage-doors': 'garage door repair' }
const GBP = ['Book your next visit online in two minutes.', 'New this month: weekday specials for groups.', 'Holiday hours: we’re open every day except Dec 25.', 'Our team is hiring. Ask us about open roles.', 'Gift cards are back for the season.', 'Thank you for 500 five-star reviews!']
const WAITING_QA = ['Meta description is 190 characters; cut it under 160.', 'Add an internal link to the booking page.', 'The price in paragraph 3 is out of date.']
const CLIENT_ASK = ['Please mention our new location opening in March.', 'Can we use a different photo? This one is from 2019.', 'Swap the call to action to “Book a free consult”.']

function article(kw: string, client: string) {
  const T = kw.replace(/^./, (x) => x.toUpperCase())
  return `${T} comes up in almost every conversation we have with customers, so here is a straight answer from the ${client} team.\n\n## What to look for\n\n- Clear, upfront pricing with no surprise fees\n- People who answer the phone and show up on time\n- Real reviews from customers near you\n\n## How ${client} does it\n\nWe keep it simple: one visit to understand what you need, a written quote, and a date that works for you. **Most jobs are booked within a week.**\n\n## Questions people ask\n\n### How much does it cost?\n\nIt depends on the size of the job, but most customers spend less than they expected. Ask us for a [free quote](https://example.com/contact).\n\n### How soon can you start?\n\nUsually within 5 business days.\n\n> Tip: book early in the season, when there is more choice of dates.\n\nReady to talk? Call us or book online today.`
}

async function seedDeliverables(c: Client, types: { kind: string; target?: number | null }[], team: User[]) {
  const [jaden, mark, , alex] = team
  const now = new Date(), svc = SERVICE[c.slug] ?? c.name.split(' ')[0].toLowerCase() + ' services', site = (c.website ?? `https://${c.slug}.com`).replace(/\/$/, '')
  // marketing deliverables: just enough for the Agency Hub counts
  const mkt = types.filter((t) => MKT.includes(t.kind))
  if (mkt.length) await db.insert(s.contentItems).values(mkt.flatMap((t) => Array.from({ length: Math.min(t.target || 2, 4) }, () => ({ clientId: c.id, kind: t.kind, status: pick(['planned', 'drafting', 'internal_qa', 'approved', 'published']), period: monthOf(0), keyword: `${t.kind} ${Math.floor(rnd() * 90 + 10)}` }))))
  const months: [number, string[]][] = [[-2, ['published', 'published', 'optimized']], [-1, ['published', 'published', 'published', 'scheduled', 'optimized']],
    [0, ['planned', 'drafting', 'needs_image', 'internal_qa', 'internal_qa', 'final_qa', 'qa_failed', 'client_review', 'changes_requested', 'approved', 'approved', 'scheduled', 'published', 'published']],
    [1, ['planned', 'planned', 'drafting', 'drafting', 'internal_qa', 'internal_qa', 'final_qa', 'client_review', 'approved']]]
  const usedKw = new Set<string>()
  for (const t of types.filter((x) => !MKT.includes(x.kind))) {
    const pool = TOPICS[t.kind] ?? TOPICS.blog
    for (const [off, statuses] of months) {
      const m = monthOf(off), n = t.kind === 'gbp' ? 4 : Math.max(2, Math.min(t.target || 3, off < 0 ? 4 : 8))
      for (let k = 0; k < n; k++) {
        const status = pick(statuses)
        let kw = ''
        for (let tries = 0; tries < 12 && (!kw || usedKw.has(kw)); tries++) kw = pick(pool).replace('{s}', svc).replace('{c}', pick(CITIES)) + ((t.kind === 'blog' && rnd() < 0.5) || tries > 4 ? ` ${pick(CITIES)}` : '')
        usedKw.add(kw)
        const live = ['published', 'optimized'].includes(status), written = !['planned'].includes(status), planned = dayIn(m, k, n)
        // live pieces went out on or before today
        const date = live && planned > iso(now) ? iso(new Date(now.getTime() - (1 + (k % 5)) * 864e5)) : planned
        const title = t.kind === 'gbp' ? null : kw.replace(/(^|\s)\S/g, (x) => x.toUpperCase())
        const [it] = await db.insert(s.contentItems).values({
          clientId: c.id, kind: t.kind, status, period: m, slot: t.kind === 'gbp' ? k + 1 : null,
          keyword: t.kind === 'gbp' ? null : kw, title, category: t.kind === 'gbp' ? pick(['Services', 'Offer', 'Update', 'Event']) : t.kind === 'blog' ? 'Guides' : null,
          body: t.kind === 'gbp' ? `${pick(GBP)} ${c.name} serves ${pick(CITIES)} and the GTA. Tap below to learn more.` : written ? `Aim for 1,200 words. Mention ${pick(CITIES)} and link to the booking page.` : null,
          cta: t.kind === 'gbp' ? pick(['Book', 'Learn more', 'Call now']) : null,
          content: t.kind !== 'gbp' && written && status !== 'drafting' ? article(kw, c.name) : null,
          metaTitle: t.kind !== 'gbp' && written ? `${title} | ${c.name}`.slice(0, 60) : null,
          metaDescription: t.kind !== 'gbp' && written ? `Everything you need to know about ${kw}: costs, timing and what to expect, from the ${c.name} team. Book a free quote today.` : null,
          urlSlug: t.kind === 'gbp' ? null : slugify(kw), linkedUrl: t.kind === 'gbp' ? site : null,
          liveUrl: live || status === 'scheduled' ? (t.kind === 'gbp' ? null : `${site}/${slugify(kw)}/`) : null,
          indexStatus: live ? pick(['indexed', 'indexed', 'indexed', 'pending', 'not_indexed']) : 'unknown',
          publishDate: ['approved', 'scheduled'].includes(status) && rnd() < 0.6 ? date : live ? date : status === 'scheduled' ? date : off >= 0 && rnd() < 0.5 ? date : null,
          publishedAt: live ? new Date(`${date}T16:00:00Z`) : null,
          createdBy: alex.id, createdAt: new Date(now.getTime() - (40 - off * 10) * 864e5), updatedAt: new Date(now.getTime() - Math.floor(rnd() * 6) * 864e5),
        }).returning()
        // the trail it took to get here
        const at = (h: number) => new Date(now.getTime() - h * 3600e3)
        const passedQa = ['final_qa', 'client_review', 'changes_requested', 'approved', 'scheduled', 'published', 'optimized'].includes(status)
        const passedFinal = ['client_review', 'changes_requested', 'approved', 'scheduled', 'published', 'optimized'].includes(status)
        if (passedQa) {
          await db.insert(s.statusLog).values({ itemId: it.id, fromStatus: 'drafting', toStatus: 'internal_qa', byUser: alex.id, via: 'team', createdAt: at(120) })
          await db.insert(s.qaReviews).values({ itemId: it.id, clientId: c.id, reviewerId: mark.id, stage: 'qa', passed: true, createdAt: at(96) })
          await db.insert(s.statusLog).values({ itemId: it.id, fromStatus: 'internal_qa', toStatus: 'final_qa', byUser: mark.id, via: 'qa', createdAt: at(96) })
        }
        if (passedFinal) {
          await db.insert(s.qaReviews).values({ itemId: it.id, clientId: c.id, reviewerId: jaden.id, stage: 'final', passed: true, createdAt: at(72) })
          await db.insert(s.statusLog).values({ itemId: it.id, fromStatus: 'final_qa', toStatus: c.seoClientApproval ? 'client_review' : 'approved', byUser: jaden.id, via: 'final', createdAt: at(72) })
        }
        if (status === 'qa_failed') {
          const why = pick(WAITING_QA)
          await db.insert(s.qaReviews).values({ itemId: it.id, clientId: c.id, reviewerId: mark.id, stage: 'qa', passed: false, comment: why, createdAt: at(20) })
          await db.insert(s.comments).values({ itemId: it.id, clientId: c.id, userId: mark.id, author: 'Mark', body: `QA: ${why}`, internal: true, createdAt: at(20) })
          await db.insert(s.statusLog).values({ itemId: it.id, fromStatus: 'internal_qa', toStatus: 'qa_failed', byUser: mark.id, via: 'qa', createdAt: at(20) })
        }
        if (status === 'changes_requested') {
          const why = pick(CLIENT_ASK)
          await db.insert(s.approvals).values({ itemId: it.id, clientId: c.id, decision: 'changes_requested', comment: why, createdAt: at(30) })
          await db.insert(s.comments).values({ itemId: it.id, clientId: c.id, author: 'Client', body: why, internal: false, createdAt: at(30) })
          await db.insert(s.statusLog).values({ itemId: it.id, fromStatus: 'client_review', toStatus: 'changes_requested', via: 'review', createdAt: at(30) })
        }
        if (['approved', 'scheduled', 'published', 'optimized'].includes(status) && c.seoClientApproval) await db.insert(s.approvals).values({ itemId: it.id, clientId: c.id, decision: 'approved', createdAt: at(48) })
        if (live && it.liveUrl) {
          const imp = Math.round(200 + rnd() * 4000)
          await db.insert(s.pageMetrics).values({ clientId: c.id, pageKey: it.liveUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '').toLowerCase(), page: it.liveUrl, clicks: Math.round(imp * (0.01 + rnd() * 0.05)), impressions: imp,
            position: Number((4 + rnd() * 20).toFixed(1)), periodStart: iso(new Date(now.getTime() - 28 * 864e5)), periodEnd: iso(new Date(now.getTime() - 864e5)) }).onConflictDoNothing()
        }
      }
    }
  }
}

async function seedTasks(team: User[]) {
  const [jaden, mark, diego, alex] = team, cl = await db.select().from(s.clients).limit(6)
  const d = (n: number) => iso(new Date(Date.now() + n * 864e5))
  await db.insert(s.tasks).values([
    { title: 'Add images to the December blogs', clientId: cl[0]?.id, assigneeId: alex.id, due: d(2), status: 'doing', createdBy: jaden.id },
    { title: 'Fix the broken links Search Console flagged', clientId: cl[1]?.id, assigneeId: mark.id, due: d(-1), createdBy: jaden.id, notes: '3 pages return 404. List is in the Search Console coverage report.' },
    { title: 'Write the Q1 keyword plan', clientId: cl[0]?.id, assigneeId: jaden.id, due: d(9), createdBy: jaden.id },
    { title: 'Ask the client for new team photos', clientId: cl[2]?.id, assigneeId: alex.id, due: d(0), createdBy: mark.id },
    { title: 'Request indexing for the new location pages', clientId: cl[3]?.id, assigneeId: mark.id, due: d(4), createdBy: jaden.id },
    { title: 'Set up the GBP posting schedule for January', clientId: cl[4]?.id, assigneeId: null, due: d(12), createdBy: jaden.id },
    { title: 'Monthly report call', clientId: cl[1]?.id, assigneeId: jaden.id, status: 'done', doneAt: new Date(Date.now() - 2 * 864e5), createdBy: jaden.id },
    { title: 'Update the service area list', clientId: cl[5]?.id, assigneeId: diego.id, status: 'done', doneAt: new Date(Date.now() - 864e5), createdBy: mark.id },
  ])
}

async function seedStrategy(team: User[]) {
  const [jaden, mark] = team
  for (const slug of ['k1speed', 'galaxy-plumbing']) {
    const c = await db.query.clients.findFirst({ where: (t, { eq }) => eq(t.slug, slug) })
    if (!c) continue
    const secs = await db.insert(s.strategySections).values([
      { clientId: c.id, position: 0, title: 'Goals for the next 6 months', body: '- Grow clicks from Google by **30%**\n- Rank on page 1 for the main service in every city we serve\n- Turn more visits into bookings with clearer calls to action', updatedBy: jaden.id },
      { clientId: c.id, position: 1, title: 'Who we’re writing for', body: '## Main audiences\n\n1. Parents planning a birthday or a family day out\n2. Office managers booking team events\n3. Adults looking for a date night or a night out\n\nWrite in a friendly, upbeat voice. Short paragraphs. Always end with a way to book.', updatedBy: jaden.id },
      { clientId: c.id, position: 2, title: 'Keyword themes', body: '| Theme | Example searches | Pages |\n|---|---|---|\n| Location | go karting Mississauga | Location pages |\n| Occasions | birthday party ideas Toronto | Blogs, experience pages |\n| Groups | team building GTA | Experience pages |', updatedBy: mark.id },
      { clientId: c.id, position: 3, title: 'Internal notes', body: 'Competitors are publishing 8–10 posts a month. Keep 15 a month through Q1.', clientVisible: false, updatedBy: jaden.id },
    ]).returning()
    await db.insert(s.strategyComments).values([
      { sectionId: secs[1].id, clientId: c.id, authorName: 'Sam Lee', fromTeam: false, body: 'Can we add seniors’ groups as an audience? They book weekday mornings.' },
      { sectionId: secs[0].id, clientId: c.id, authorId: jaden.id, authorName: 'Jaden', fromTeam: true, body: 'Updated the goals after our call on the 3rd.', resolvedAt: new Date(), resolvedBy: jaden.id },
    ])
  }
}

main().then(() => sql.end()).catch(async (e) => { console.error(e); await sql.end(); process.exit(1) })
