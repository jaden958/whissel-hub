import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { clientMembers, users } from '@/db/schema'
import { requireClientAccess, isAdmin } from '@/lib/perm'
import { isMkt, shortDay, shortUrl } from '@/lib/format'
import { AutoSubmit, Submit } from '@/components/Buttons'
import { addMember, setMemberRole, removeMember } from '../../actions'

export default async function Access({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const { me, client } = await requireClientAccess(slug)
  const admin = isAdmin(me)
  const people = await db.select({ id: users.id, email: users.email, name: users.name, verified: users.emailVerified, role: clientMembers.role, since: clientMembers.createdAt })
    .from(clientMembers).innerJoin(users, eq(users.id, clientMembers.userId)).where(eq(clientMembers.clientId, client.id)).orderBy(users.email)
  const seo = client.contentTypes.some((t) => !isMkt(t.kind)), mkt = client.contentTypes.some((t) => isMkt(t.kind))
  const roleSelect = (cur: string, name = 'role') => <select name={name} defaultValue={cur} aria-label="Access level" className="w-auto min-h-9"><option value="approver">Can approve</option><option value="viewer">View only</option></select>
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="panel">
        <h2>People with a portal login ({people.length})</h2>
        {people.length ? (
          <ul className="m-0 list-none p-0">
            {people.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2.5 border-b border-line py-2.5 last:border-b-0">
                <div className="grid min-w-0 flex-1"><b>{p.name || p.email}</b><span className="text-xs text-muted">{p.email} · {p.verified ? `since ${shortDay(p.since)}` : 'hasn’t signed in yet'}</span></div>
                {admin ? <>
                  <form action={setMemberRole.bind(null, client.id, p.id)}><AutoSubmit>{roleSelect(p.role)}</AutoSubmit></form>
                  <form action={removeMember.bind(null, client.id, p.id)}><Submit className="btn btn-ghost btn-sm btn-danger" confirm={`Remove ${p.email}’s portal access?`}>Remove</Submit></form>
                </> : <span className="sm">{p.role === 'viewer' ? 'View only' : 'Can approve'}</span>}
              </li>
            ))}
          </ul>
        ) : <p className="sm">Nobody from this client can sign in yet.</p>}
      </section>
      <section className="panel">
        <h2>Add someone</h2>
        {admin ? (
          <form action={addMember.bind(null, client.id)} className="grid gap-4">
            <label>Email<input type="email" name="email" required placeholder={`name@${shortUrl(client.website).split('/')[0] || 'company.com'}`} /></label>
            <label>Name<input name="name" placeholder="Optional" /></label>
            <label>Access{roleSelect('approver')}</label>
            <div><Submit>Give portal access</Submit></div>
            <p className="sm m-0">They sign in at the hub with their email. We send them a one-time link, so there’s no password to set up.</p>
          </form>
        ) : <p className="sm">Only an admin can give portal access.</p>}
        <h3 className="mt-5 mb-1.5 font-sans text-base font-bold">What they see</h3>
        <ul className="sm m-0 list-disc pl-5">
          <li>{seo ? `SEO deliverables to review${client.seoClientApproval ? '' : ' (approval is off: they only see approved work)'}, analytics and strategy` : 'No SEO'}</li>
          <li>{mkt || client.reportInPortal ? `Marketing tab${client.reportInPortal ? ' with running ads and the monthly report' : ''}` : 'No marketing'}</li>
        </ul>
      </section>
    </div>
  )
}
