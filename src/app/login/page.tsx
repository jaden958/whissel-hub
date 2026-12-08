import { redirect } from 'next/navigation'
import { AuthError } from 'next-auth'
import { signIn } from '@/auth'
import { getMe } from '@/lib/perm'
import { Submit } from '@/components/Buttons'

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; email?: string }> }) {
  if (await getMe()) redirect('/')
  const { error, email } = await searchParams
  async function send(fd: FormData) {
    'use server'
    const address = String(fd.get('email') || '').trim().toLowerCase()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) redirect('/login?error=Email')
    try { await signIn('resend', { email: address, redirectTo: '/' }) }
    catch (e) { if (e instanceof AuthError) redirect(`/login?error=${e.type === 'AccessDenied' ? 'AccessDenied' : 'Email'}&email=${encodeURIComponent(address)}`); throw e }
  }
  const msg = error === 'AccessDenied' ? 'That email isn’t set up for the hub. Ask Whissel Strategies to add you.' : error === 'Verification' ? 'That link has expired or was already used. Send a new one.' : error ? 'Couldn’t send the link. Check the address and try again.' : null
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <form action={send} className="panel grid w-full max-w-sm gap-4 p-7">
        <img src="/brand/whissel-logo.svg" alt="Whissel Strategies" className="h-8 w-auto justify-self-start" />
        <h1 className="text-5xl">Sign in</h1>
        <p className="sm -mt-2">We’ll email you a link. No password needed.</p>
        {msg && <p role="alert" className="rounded-lg bg-red-bg px-3 py-2 text-sm text-red">{msg}</p>}
        <label>Email<input name="email" type="email" required autoComplete="email" defaultValue={email} autoFocus /></label>
        <Submit>Email me a sign-in link</Submit>
      </form>
    </main>
  )
}
