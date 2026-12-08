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

    // deliverables in progress this month (just enough for the counts)
    const statuses = ['planned', 'drafting', 'internal_qa', 'final_qa', 'client_review', 'approved', 'published']
    const items = c.types.flatMap((t) => Array.from({ length: Math.min(t.target || 2, 6) }, () => ({ clientId: row.id, kind: t.kind, status: statuses[Math.floor(rnd() * statuses.length)], period: iso(new Date(today.getFullYear(), today.getMonth(), 1)) })))
    if (items.length) await db.insert(s.contentItems).values(items)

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

  console.log(`Seeded ${data.clients.length} clients, ${data.deals.length} other pipeline deals and ${team.length + 1} logins.`)
}

main().then(() => sql.end()).catch(async (e) => { console.error(e); await sql.end(); process.exit(1) })
