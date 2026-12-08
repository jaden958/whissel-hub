'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function Tabs({ base, items, label }: { base: string; items: [string, string][]; label: string }) {
  const path = usePathname()
  return (
    <nav className="ctabs" aria-label={label}>
      {items.map(([k, l]) => { const href = k ? `${base}/${k}` : base, on = path === href
        return <Link key={k} href={href} aria-current={on ? 'page' : undefined}>{l}</Link> })}
    </nav>
  )
}
