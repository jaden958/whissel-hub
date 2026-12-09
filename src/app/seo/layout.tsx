import { Header } from '@/components/Header'
import { requireAgency } from '@/lib/perm'

export default async function SeoLayout({ children }: { children: React.ReactNode }) {
  await requireAgency()
  return (
    <>
      <Header hub="seo" nav={[
        { href: '/seo', label: 'Clients', match: ['/seo', '/seo/clients', '/seo/items'] },
        { href: '/seo/qa', label: 'Quality Assurance' },
        { href: '/seo/publishing', label: 'Publishing' },
        { href: '/seo/tasks', label: 'Team Tasks' },
      ]} />
      <main className="wrap py-9">{children}</main>
    </>
  )
}
