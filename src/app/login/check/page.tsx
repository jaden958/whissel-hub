export default function Check() {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="panel grid w-full max-w-sm gap-3 p-7">
        <h1 className="text-5xl">Check your email</h1>
        <p className="muted">We sent you a sign-in link. It works once and expires in 30 minutes.</p>
        <a className="text-sm font-semibold text-orange-soft" href="/login">Use a different email</a>
      </div>
    </main>
  )
}
