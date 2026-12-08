'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

// underlined tabs; a tab is on when the address is its own, or starts with one of its `also` paths
export function PathTabs({ items, label, className = 'ctabs' }: { items: { href: string; label: React.ReactNode; also?: string[] }[]; label: string; className?: string }) {
  const path = usePathname()
  return (
    <nav className={className} aria-label={label}>
      {items.map((t) => { const on = path === t.href || !!t.also?.some((a) => path === a || path.startsWith(a + '/'))
        return <Link key={t.href} href={t.href} aria-current={on ? 'page' : undefined}>{t.label}</Link> })}
    </nav>
  )
}
