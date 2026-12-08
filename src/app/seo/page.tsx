import Link from 'next/link'
import { Header } from '@/components/Header'
import { requireAgency } from '@/lib/perm'

// placeholder until this hub is rebuilt in Next.js; the current hub keeps running meanwhile
export default async function Hub() {
  await requireAgency()
  const old = process.env.CURRENT_HUB_URL
  return (
    <>
      <Header hub="seo" nav={[{ href: '/seo', label: 'Clients' }]} />
      <main className="wrap py-16">
        <div className="panel mx-auto max-w-xl text-center">
          <h1>SEO Hub</h1>
          <p className="muted">This hub is being rebuilt. Until it’s done, keep using the current hub.</p>
          <div className="mt-4 flex justify-center gap-2">{old && <a className="btn btn-primary" href={`${old}/#/seo`}>Open the current SEO Hub</a>}<Link className="btn" href="/agency">Agency Hub</Link></div>
        </div>
      </main>
    </>
  )
}
