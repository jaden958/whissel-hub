// Google sign-in for the jobs. Search Console and GA4 use a service account (its JSON key file lives on the server,
// path in GOOGLE_SERVICE_ACCOUNT_FILE). Google Ads uses an OAuth refresh token (see scripts/google-ads-token.ts).
import { readFileSync } from 'node:fs'
import { createSign } from 'node:crypto'
import { getJson } from './common'

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const cache = new Map<string, { token: string; exp: number }>()
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
type Token = { access_token: string; expires_in: number }

export const hasServiceAccount = () => !!process.env.GOOGLE_SERVICE_ACCOUNT_FILE

let key: { client_email: string; private_key: string } | null = null
export async function serviceToken(scope: string) {
  const hit = cache.get(scope)
  if (hit && hit.exp > Date.now() + 60_000) return hit.token
  key ??= JSON.parse(readFileSync(process.env.GOOGLE_SERVICE_ACCOUNT_FILE!, 'utf8'))
  const now = Math.floor(Date.now() / 1000)
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: key!.client_email, scope, aud: TOKEN_URL, iat: now, exp: now + 3600 })}`
  const sig = createSign('RSA-SHA256').update(unsigned).sign(key!.private_key, 'base64url')
  const t = await getJson<Token>(TOKEN_URL, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  })
  cache.set(scope, { token: t.access_token, exp: Date.now() + t.expires_in * 1000 })
  return t.access_token
}

export async function refreshedToken(clientId: string, clientSecret: string, refreshToken: string) {
  const hit = cache.get(`refresh:${clientId}`)
  if (hit && hit.exp > Date.now() + 60_000) return hit.token
  const t = await getJson<Token>(TOKEN_URL, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken }),
  })
  cache.set(`refresh:${clientId}`, { token: t.access_token, exp: Date.now() + t.expires_in * 1000 })
  return t.access_token
}
