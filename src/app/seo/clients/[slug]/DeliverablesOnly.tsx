'use client'
import { usePathname } from 'next/navigation'
import { PATH_KIND } from '@/lib/seo'

// shows its children only on the Deliverables calendar and the per-type lists
export function DeliverablesOnly({ base, children }: { base: string; children: React.ReactNode }) {
  const rest = usePathname().slice(base.length + 1).split('/')
  return rest[0] === 'deliverables' || (rest[0] in PATH_KIND && rest.length === 1) ? children : null
}
