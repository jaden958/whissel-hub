// Sign-in: one-time email links (no passwords). Only people already added in the hub can sign in:
// the team (Agency Hub → team) and client logins (a client's Portal access).
import NextAuth from 'next-auth'
import Resend from 'next-auth/providers/resend'
import { DrizzleAdapter } from '@auth/drizzle-adapter'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { users, accounts, sessions, verificationTokens } from '@/db/schema'

const from = process.env.EMAIL_FROM || 'Whissel Strategies <hub@whisselstrategies.com>'

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, { usersTable: users, accountsTable: accounts, sessionsTable: sessions, verificationTokensTable: verificationTokens }),
  session: { strategy: 'database', maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: '/login', verifyRequest: '/login/check', error: '/login' },
  providers: [
    Resend({
      apiKey: process.env.RESEND_API_KEY,
      from,
      maxAge: 30 * 60, // links work for 30 minutes
      async sendVerificationRequest({ identifier, url, provider }) {
        // no Resend key (development): print the link instead of emailing it
        if (!provider.apiKey) { console.log(`\n  Sign-in link for ${identifier}:\n  ${url}\n`); return }
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${provider.apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: provider.from, to: identifier, subject: 'Your sign-in link for the Whissel hub',
            text: `Sign in to the Whissel hub:\n${url}\n\nThe link works once and expires in 30 minutes. If you didn't ask for it, ignore this email.`,
            html: `<div style="font-family:system-ui,sans-serif;max-width:480px"><h2 style="margin:0 0 12px">Sign in to the Whissel hub</h2><p><a href="${url}" style="display:inline-block;background:#f26b21;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:700">Sign in</a></p><p style="color:#666;font-size:14px">The link works once and expires in 30 minutes. If you didn't ask for it, ignore this email.</p></div>`,
          }),
        })
        if (!res.ok) throw new Error(`Resend: ${res.status} ${await res.text()}`)
      },
    }),
  ],
  callbacks: {
    // only people the team has added can get a link; strangers see "not invited" without learning anything else
    async signIn({ user }) {
      if (!user.email) return false
      const found = await db.query.users.findFirst({ where: eq(users.email, user.email.toLowerCase()) })
      return !!found
    },
    async session({ session, user }) {
      session.user.id = user.id
      return session
    },
  },
})
