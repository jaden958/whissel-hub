# Whissel Hub (Next.js)

The Whissel Strategies hub, rebuilt in Next.js. Done so far: the **foundation**, the **Agency Hub** and the **SEO Hub**.
The Marketing Hub and client portal still run on the current hub until they're rebuilt; their pages here link to it.

**Stack:** Next.js 15 (App Router) · TypeScript · NextAuth v5 (email sign-in links) · Drizzle ORM · PostgreSQL · Tailwind CSS 4 · pnpm · Resend

## What's in it

| Area | Where |
|---|---|
| Sign-in with one-time email links, only for people already added | `src/auth.ts`, `src/app/login` |
| Roles and access checks (team, admin, reviewers, client approver/viewer) | `src/lib/perm.ts` |
| Database tables | `src/db/schema.ts` (migrations in `drizzle/`) |
| Agency Hub: All clients, Analytics, Pipeline, Onboarding | `src/app/agency` |
| Client account: Overview, Onboarding, Settings, Connections, Portal access | `src/app/agency/clients/[slug]` |
| SEO Hub: Clients, Quality Assurance, Publishing, Tasks | `src/app/seo` |
| SEO client pages: Overview, Analytics, Deliverables (calendar and a list per type), Plan, Strategy | `src/app/seo/clients/[slug]` |
| A deliverable: the article, edit form, QA checklist, comments, tasks, history, undo | `src/app/seo/items/[id]` |
| QA rules: writer → Mark → Jaden → client → published (the only place status changes) | `src/lib/workflow.ts` |
| Changes (server actions, every one checks the role first) | `src/app/agency/**/actions.ts`, `src/app/seo/actions.ts` |
| Shared look: header, hub switcher, tables, stat boxes, pills, tabs | `src/components`, `src/app/globals.css` |

Every page and action checks permissions on the server (`requireAgency`, `requireAdmin`, `requireClientAccess`).
Client logins can't open Agency Hub pages or other clients' accounts.

## Run it locally

```bash
pnpm install
cp .env.example .env          # set DATABASE_URL and AUTH_SECRET (openssl rand -base64 32)
pnpm db:migrate               # create the tables
pnpm db:seed                  # sample clients, team logins and made-up numbers (local only)
pnpm dev
```

Open http://localhost:3000 and sign in as `jaden@whisselstrategies.com` (admin). Without `RESEND_API_KEY`,
the sign-in link is printed in the terminal instead of emailed. `sam@example.com` is a sample client login.

## Deploy (VPS)

1. PostgreSQL on the server (or a managed one). Set `DATABASE_URL`.
2. Set `AUTH_SECRET`, `AUTH_URL` (the site address), `RESEND_API_KEY`, `EMAIL_FROM` (a domain verified in Resend),
   and `CURRENT_HUB_URL` (the current hub, for the hubs not rebuilt yet).
3. `pnpm install --frozen-lockfile && pnpm db:migrate && pnpm build && pnpm start`
   (behind Caddy or Nginx for HTTPS; Coolify or Docker + PM2 to keep it running).
4. Back up the database nightly to storage off the server.

## Database changes

Edit `src/db/schema.ts`, then `pnpm db:generate` (writes a migration in `drizzle/`) and `pnpm db:migrate`.

## Still to come

- SEO Hub extras: the image library and images on deliverables (needs file storage: Cloudinary or S3), AI notes, and the bot API for the writer and Grok (WordPress)
- Marketing Hub: ads, landing pages, reports, leads, QA (Diego), publishing
- Client portal, including the client onboarding page
- Nightly jobs: Search Console, GA4, AIclicks, Google Ads, Meta, TikTok, Drive photos; lead intake webhooks
- Moving the data over from the current hub (Supabase)
- Sentry (`SENTRY_DSN` is reserved in `.env.example`)
