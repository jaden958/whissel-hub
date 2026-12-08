// Who is signed in, and what they may see. Every page and action checks here on the server.
import 'server-only'
import { cache } from 'react'
import { redirect, notFound } from 'next/navigation'
import { and, eq } from 'drizzle-orm'
import { auth } from '@/auth'
import { db } from '@/db'
import { users, clientMembers, clients } from '@/db/schema'

export type Me = typeof users.$inferSelect & { memberships: { clientId: string; role: 'approver' | 'viewer'; slug: string; name: string }[] }

export const getMe = cache(async (): Promise<Me | null> => {
  const session = await auth()
  if (!session?.user?.id) return null
  const me = await db.query.users.findFirst({ where: eq(users.id, session.user.id) })
  if (!me) return null
  const memberships = await db.select({ clientId: clientMembers.clientId, role: clientMembers.role, slug: clients.slug, name: clients.name })
    .from(clientMembers).innerJoin(clients, eq(clients.id, clientMembers.clientId)).where(and(eq(clientMembers.userId, me.id), eq(clients.active, true)))
  return { ...me, memberships }
})

export async function requireUser() {
  const me = await getMe()
  if (!me) redirect('/login')
  return me
}
// the Whissel team (both hubs and the Agency Hub)
export async function requireAgency() {
  const me = await requireUser()
  if (!me.agencyRole) redirect('/portal')
  return me
}
export async function requireAdmin() {
  const me = await requireAgency()
  if (me.agencyRole !== 'admin') throw new Error('Only an admin can do this.')
  return me
}
export const isAdmin = (me: Me | null) => me?.agencyRole === 'admin'

// a client account the signed-in person may open: any client for the team, only their own for client logins
export async function requireClientAccess(slug: string) {
  const me = await requireUser()
  const client = await db.query.clients.findFirst({ where: eq(clients.slug, slug) })
  if (!client) notFound()
  if (!me.agencyRole && !me.memberships.some((m) => m.clientId === client.id)) notFound()
  return { me, client }
}
