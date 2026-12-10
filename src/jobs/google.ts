// Google sign-in for the jobs. One OAuth refresh token (from `pnpm google:token`) covers Search Console, GA4 and Google Ads:
// it reads whatever the signed-in Google account can see. Set GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN.
// Optional instead, for Search Console and GA4: a service-account JSON key (GOOGLE_SERVICE_ACCOUNT_FILE), if your organization allows keys.
import { readFileSync } from 'node:fs'
import { createSign } from 'node:crypto'
import { getJson } from './common'

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const cache = new Map<string, { token: string; exp: number }>()
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
type Token = { access_token: string; expires_in: number }

export const hasOAuth = () => ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN'].every((k) => process.env[k])
export const googleReady = () => !!process.env.GOOGLE_SERVICE_ACCOUNT_FILE || hasOAuth()

// an access token for Search Console or GA4: the service account if one is set, otherwise the OAuth sign-in
export async function googleToken(scope: string) {
  return process.env.GOOGLE_SERVICE_ACCOUNT_FILE ? serviceToken(scope) : oauthToken()
}

let key: { client_email: string; private_key: string } | null = null
async function serviceToken(scope: string) {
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

export async function oauthToken() {
  const hit = cache.get('oauth')
  if (hit && hit.exp > Date.now() + 60_000) return hit.token
  const e = process.env
  const t = await getJson<Token>(TOKEN_URL, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', client_id: e.GOOGLE_OAUTH_CLIENT_ID!, client_secret: e.GOOGLE_OAUTH_CLIENT_SECRET!, refresh_token: e.GOOGLE_REFRESH_TOKEN! }),
  })
  cache.set('oauth', { token: t.access_token, exp: Date.now() + t.expires_in * 1000 })
  return t.access_token
}
