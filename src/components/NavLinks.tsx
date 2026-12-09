'use client'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'

// top tabs: a tab is "on" when the address starts with its path (and matches its ?view, if it has one)
export function NavLinks({ items }: { items: { href: string; label: string; match?: string[]; exact?: boolean }[] }) {
  const path = usePathname(), params = useSearchParams()
  const isOn = (it: { href: string; match?: string[]; exact?: boolean }) => {
    const [p, q] = it.href.split('?')
    if (q) return path === p && params.toString() === q
    // a hub's own root (/agency, /seo) only matches itself, so it doesn't light up on every page of the hub
    return (it.match ?? [p]).some((m) => path === m || (!it.exact && m.split('/').length > 2 && path.startsWith(m + '/'))) && !(p === '/agency' && params.get('view'))
  }
  return (
    <nav aria-label="Sections" className="flex gap-1 rounded-xl border border-line bg-[#141414] p-1">
      {items.map((n) => { const on = isOn(n)
        return <Link key={n.href} href={n.href} aria-current={on ? 'page' : undefined}
          className={`rounded-lg px-3.5 py-2 text-sm font-semibold no-underline ${on ? 'bg-[linear-gradient(120deg,#ff9a1f,#ff4a1f)] text-white' : 'text-[#b5b1ac] hover:text-white'}`}>{n.label}</Link> })}
    </nav>
  )
}
