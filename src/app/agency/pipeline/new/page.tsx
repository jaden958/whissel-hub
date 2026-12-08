import Link from 'next/link'
import { isNotNull } from 'drizzle-orm'
import { db } from '@/db'
import { users } from '@/db/schema'
import { getMe, isAdmin } from '@/lib/perm'
import { PageHead } from '@/components/PageHead'
import { DealForm } from '../DealForm'

export default async function NewDeal() {
  const [me, team] = await Promise.all([getMe(), db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(isNotNull(users.agencyRole))])
  return (
    <>
      <Link href="/agency/pipeline" className="crumbs">Pipeline</Link>
      <PageHead title="Add prospect" />
      <p className="sm -mt-3 mb-5">Add a business you’re talking to. Move it to Pitched when the proposal goes out, and to Onboarding when they sign.</p>
      <DealForm deal={null} team={team} admin={isAdmin(me)} />
    </>
  )
}
