import { requireUser } from '@/lib/perm'
import { signOut } from '@/auth'

// placeholder until the client portal is rebuilt
export default async function Portal() {
  const me = await requireUser()
  const old = process.env.CURRENT_HUB_URL
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="panel grid w-full max-w-md gap-3 p-7">
        <img src="/brand/whissel-logo.svg" alt="Whissel Strategies" className="h-8 w-auto justify-self-start" />
        <h1 className="text-5xl">Hi{me.name ? `, ${me.name.split(' ')[0]}` : ''}</h1>
        <p className="muted">Your new client portal is on its way. For now, your account is in the current portal.</p>
        {me.memberships.map((m) => old && <a key={m.clientId} className="btn btn-primary" href={`${old}/#/portal/${m.slug}`}>Open {m.name}</a>)}
        <form action={async () => { 'use server'; await signOut({ redirectTo: '/login' }) }}><button className="btn btn-ghost btn-sm">Sign out</button></form>
      </div>
    </main>
  )
}
