// Website forms and Zapier send leads here: POST /api/leads?c=<client>&k=<key>, as JSON or a normal form post.
// name, email, phone and message are read; anything else is kept under its own name. Looks-like-spam is flagged, never dropped.
import { timingSafeEqual } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { clients, leads } from '@/db/schema'
import { leadLooksSpam } from '@/lib/leads'

const NAME = /^(name|full[_ ]?name|your[_ ]?name|first[_ ]?name)$/i, EMAIL = /e-?mail/i, PHONE = /phone|tel|mobile|cell/i, MSG = /^(message|comments?|details|inquiry|enquiry|your[_ ]?message)$/i
const SKIP = /^(k|c|key|g-recaptcha-response|_.*|utm_.*|submit|form_id|page_url)$/i
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }

export async function POST(req: Request) {
  const url = new URL(req.url), slug = url.searchParams.get('c') ?? '', key = url.searchParams.get('k') ?? ''
  const c = slug ? await db.query.clients.findFirst({ where: eq(clients.slug, slug) }) : null
  if (!c?.leadKey || !key || !same(c.leadKey, key)) return Response.json({ error: 'Unknown form address' }, { status: 404 })
  if (Number(req.headers.get('content-length') || 0) > 100_000) return Response.json({ error: 'Too large' }, { status: 413 })
  let raw: Record<string, unknown> = {}
  try {
    raw = (req.headers.get('content-type') || '').includes('application/json') ? await req.json() : Object.fromEntries((await req.formData()).entries())
  } catch { return Response.json({ error: 'Couldn’t read the form' }, { status: 400 }) }
  const out = { name: null as string | null, email: null as string | null, phone: null as string | null, message: null as string | null }, fields: Record<string, string> = {}
  let first = '', last = ''
  for (const [k, v] of Object.entries(raw).slice(0, 60)) {
    if (typeof v !== 'string' && typeof v !== 'number') continue
    const val = String(v).trim().slice(0, 5000); if (!val || SKIP.test(k)) continue
    if (/^first[_ ]?name$/i.test(k)) first = val
    else if (/^last[_ ]?name$/i.test(k)) last = val
    else if (NAME.test(k) && !out.name) out.name = val.slice(0, 200)
    else if (EMAIL.test(k) && !out.email) out.email = val.slice(0, 200).toLowerCase()
    else if (PHONE.test(k) && !out.phone) out.phone = val.slice(0, 60)
    else if (MSG.test(k) && !out.message) out.message = val
    else fields[k.slice(0, 80)] = val.slice(0, 500)
  }
  if (!out.name && (first || last)) out.name = `${first} ${last}`.trim().slice(0, 200)
  if (!out.name && !out.email && !out.phone && !out.message) return Response.json({ error: 'The form was empty' }, { status: 400 })
  const campaign = url.searchParams.get('campaign') || (typeof raw.utm_campaign === 'string' ? raw.utm_campaign : null)
  await db.insert(leads).values({ ...out, fields, clientId: c.id, source: 'website', campaign: campaign?.slice(0, 200) ?? null, spamGuess: leadLooksSpam({ ...out, fields }) })
  return Response.json({ ok: true })
}
