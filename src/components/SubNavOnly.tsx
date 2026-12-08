'use client'
import { usePathname } from 'next/navigation'
import { PATH_KIND } from '@/lib/seo'

// shows its children only on a client's calendar page (`segment`) and the per-type lists
export function SubNavOnly({ base, segment, children }: { base: string; segment: string; children: React.ReactNode }) {
  const rest = usePathname().slice(base.length + 1).split('/')
  return rest[0] === segment || (rest[0] in PATH_KIND && rest.length === 1) ? children : null
}
