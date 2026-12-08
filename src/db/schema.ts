// Database tables (Drizzle). Change this file, then run `pnpm db:generate` and `pnpm db:migrate`.
import {
  pgTable, pgEnum, text, timestamp, boolean, integer, uuid, jsonb, date, numeric, primaryKey, uniqueIndex, index,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import type { AdapterAccountType } from 'next-auth/adapters'

// ───────────────────────────────────────────── people and sign-in (NextAuth tables + our roles)
export const agencyRole = pgEnum('agency_role', ['admin', 'team'])

export const users = pgTable('users', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text('name'),
  email: text('email').notNull().unique(),
  emailVerified: timestamp('email_verified', { mode: 'date' }),
  image: text('image'),
  // null = a client login; 'team' and 'admin' = Whissel staff
  agencyRole: agencyRole('agency_role'),
  firstReviewer: boolean('first_reviewer').notNull().default(false), // SEO QA step 1 (Mark)
  finalReviewer: boolean('final_reviewer').notNull().default(false), // SEO QA step 2 (Jaden)
  marketingReviewer: boolean('marketing_reviewer').notNull().default(false), // Marketing QA (Diego)
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const accounts = pgTable('accounts', {
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: text('type').$type<AdapterAccountType>().notNull(),
  provider: text('provider').notNull(),
  providerAccountId: text('provider_account_id').notNull(),
  refresh_token: text('refresh_token'),
  access_token: text('access_token'),
  expires_at: integer('expires_at'),
  token_type: text('token_type'),
  scope: text('scope'),
  id_token: text('id_token'),
  session_state: text('session_state'),
}, (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })])

export const sessions = pgTable('sessions', {
  sessionToken: text('session_token').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { mode: 'date' }).notNull(),
})

export const verificationTokens = pgTable('verification_tokens', {
  identifier: text('identifier').notNull(),
  token: text('token').notNull(),
  expires: timestamp('expires', { mode: 'date' }).notNull(),
}, (t) => [primaryKey({ columns: [t.identifier, t.token] })])

// ───────────────────────────────────────────── clients
export type ContentType = { kind: string; target?: number }

export const clients = pgTable('clients', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  website: text('website'),
  logoUrl: text('logo_url'),
  active: boolean('active').notNull().default(true),
  // deliverable types and monthly targets, both hubs: [{ kind: 'blog', target: 4 }, { kind: 'ad' }]
  contentTypes: jsonb('content_types').$type<ContentType[]>().notNull().default(sql`'[]'::jsonb`),
  seoClientApproval: boolean('seo_client_approval').notNull().default(true),
  marketingClientApproval: boolean('marketing_client_approval').notNull().default(true),
  reportInPortal: boolean('report_in_portal').notNull().default(false),
  leadsEnabled: boolean('leads_enabled').notNull().default(false),
  leadsInPortal: boolean('leads_in_portal').notNull().default(false),
  // analytics sources
  gscSite: text('gsc_site'),
  ga4Property: text('ga4_property'),
  aiclicksDomain: text('aiclicks_domain'),
  analyticsSyncedAt: timestamp('analytics_synced_at', { withTimezone: true }),
  analyticsError: text('analytics_error'),
  // ad accounts
  googleAdsCustomer: text('google_ads_customer'),
  metaAdAccount: text('meta_ad_account'),
  tiktokAdvertiserId: text('tiktok_advertiser_id'),
  adsSyncedAt: timestamp('ads_synced_at', { withTimezone: true }),
  adsError: text('ads_error'),
  driveFolderId: text('drive_folder_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const memberRole = pgEnum('member_role', ['approver', 'viewer'])

// client logins: which client accounts a person can see in the portal
export const clientMembers = pgTable('client_members', {
  clientId: uuid('client_id').notNull().references(() => clients.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  role: memberRole('role').notNull().default('approver'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.clientId, t.userId] })])

// ───────────────────────────────────────────── pipeline: prospect → pitched → onboarding → active, and lost
export const dealStage = pgEnum('deal_stage', ['prospect', 'pitched', 'onboarding', 'active', 'lost'])
export const dealTier = pgEnum('deal_tier', ['low', 'mid', 'high'])

export const pipelineDeals = pgTable('pipeline_deals', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  website: text('website'),
  contactName: text('contact_name'),
  contactEmail: text('contact_email'),
  services: text('services').array().notNull().default(sql`'{}'::text[]`), // 'seo' | 'marketing'
  tier: dealTier('tier'),
  stage: dealStage('stage').notNull().default('prospect'),
  ownerId: text('owner_id').references(() => users.id, { onDelete: 'set null' }),
  pitchedOn: date('pitched_on'),
  signedOn: date('signed_on'),
  onboardedOn: date('onboarded_on'),
  lostOn: date('lost_on'),
  lostReason: text('lost_reason'),
  notes: text('notes'),
  clientId: uuid('client_id').references(() => clients.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex('pipeline_deals_client').on(t.clientId).where(sql`${t.clientId} is not null`), index('pipeline_deals_stage').on(t.stage)])

// ───────────────────────────────────────────── onboarding steps (team and client), shown while a deal is "onboarding"
export const stepOwner = pgEnum('step_owner', ['team', 'client'])

export const onboardingSteps = pgTable('onboarding_steps', {
  id: uuid('id').primaryKey().defaultRandom(),
  clientId: uuid('client_id').notNull().references(() => clients.id, { onDelete: 'cascade' }),
  section: text('section').notNull().default('Getting started'),
  title: text('title').notNull(),
  details: text('details'),
  owner: stepOwner('owner').notNull().default('team'),
  assigneeId: text('assignee_id').references(() => users.id, { onDelete: 'set null' }),
  due: date('due'),
  sort: integer('sort').notNull().default(0),
  answer: text('answer'),
  answeredAt: timestamp('answered_at', { withTimezone: true }),
  doneAt: timestamp('done_at', { withTimezone: true }),
  doneBy: text('done_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('onboarding_steps_client').on(t.clientId, t.sort)])

// ───────────────────────────────────────────── deliverables (SEO and Marketing). Only what the Agency Hub needs so far;
// the hub rebuilds add the rest (content, images, QA reviews, comments...)
export const contentItems = pgTable('content_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  clientId: uuid('client_id').notNull().references(() => clients.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  status: text('status').notNull().default('planned'),
  period: date('period'),
  title: text('title'),
  keyword: text('keyword'),
  publishDate: date('publish_date'),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('content_items_client').on(t.clientId, t.status)])

// ───────────────────────────────────────────── numbers pulled by the nightly syncs
export const analyticsDaily = pgTable('analytics_daily', {
  clientId: uuid('client_id').notNull().references(() => clients.id, { onDelete: 'cascade' }),
  day: date('day').notNull(),
  clicks: integer('clicks'), // Search Console
  impressions: integer('impressions'),
  position: numeric('position', { mode: 'number' }),
  organicSessions: integer('organic_sessions'), // GA4
  organicKeyEvents: numeric('organic_key_events', { mode: 'number' }),
  aiVisibility: numeric('ai_visibility', { mode: 'number' }), // AIclicks, percent
}, (t) => [primaryKey({ columns: [t.clientId, t.day] })])

export const adPlatform = pgEnum('ad_platform', ['google', 'meta', 'tiktok'])

export const adMetricsDaily = pgTable('ad_metrics_daily', {
  clientId: uuid('client_id').notNull().references(() => clients.id, { onDelete: 'cascade' }),
  platform: adPlatform('platform').notNull(),
  day: date('day').notNull(),
  spend: numeric('spend', { mode: 'number' }).notNull().default(0),
  impressions: integer('impressions').notNull().default(0),
  clicks: integer('clicks').notNull().default(0),
  conversions: numeric('conversions', { mode: 'number' }).notNull().default(0),
  conversionValue: numeric('conversion_value', { mode: 'number' }).notNull().default(0),
  activeAds: integer('active_ads').notNull().default(0),
  currency: text('currency').notNull().default('CAD'),
}, (t) => [primaryKey({ columns: [t.clientId, t.platform, t.day] })])
