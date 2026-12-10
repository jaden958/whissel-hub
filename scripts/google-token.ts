// Gets the Google Ads refresh token, once. Run on your own computer (it opens a sign-in page in your browser):
//   GOOGLE_ADS_CLIENT_ID=... GOOGLE_ADS_CLIENT_SECRET=... pnpm google-ads:token
// Sign in with the Google account that has access to the agency's Google Ads manager account.
// Put the printed token in GOOGLE_ADS_REFRESH_TOKEN in .env on the server. Don't commit it or paste it into chat.
import 'dotenv/config'
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'

const id = process.env.GOOGLE_ADS_CLIENT_ID, secret = process.env.GOOGLE_ADS_CLIENT_SECRET
if (!id || !secret) {
  console.error('Set GOOGLE_ADS_CLIENT_ID and GOOGLE_ADS_CLIENT_SECRET first (the OAuth client of type "Desktop app").')
  process.exit(1)
}
const port = 8765, redirect = `http://127.0.0.1:${port}`, state = randomBytes(16).toString('hex')
const url = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
  client_id: id, redirect_uri: redirect, response_type: 'code', scope: 'https://www.googleapis.com/auth/adwords', access_type: 'offline', prompt: 'consent', state,
})}`

const server = createServer(async (req, res) => {
  const q = new URL(req.url || '/', redirect).searchParams
  if (!q.get('code') && !q.get('error')) { res.end(); return }
  if (q.get('state') !== state || !q.get('code')) {
    res.end('Sign-in failed. Check the terminal.')
    console.error('Sign-in failed:', q.get('error') || 'the reply did not match this request')
    server.close(); return
  }
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code: q.get('code')!, client_id: id, client_secret: secret, redirect_uri: redirect, grant_type: 'authorization_code' }),
  })
  const t = await r.json() as { refresh_token?: string; error_description?: string }
  res.end(t.refresh_token ? 'Done. You can close this tab and go back to the terminal.' : 'No refresh token came back. Check the terminal.')
  if (t.refresh_token) console.log(`\nGOOGLE_ADS_REFRESH_TOKEN=${t.refresh_token}\n\nPut this line in .env on the server.`)
  else console.error('No refresh token:', t.error_description || r.status)
  server.close()
})
server.listen(port, '127.0.0.1', () => console.log(`Open this address in your browser and sign in:\n\n${url}\n`))
