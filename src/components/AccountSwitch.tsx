'use client'
import { useRouter } from 'next/navigation'

// for logins with more than one account (and the team, previewing)
export function AccountSwitch({ accounts, current }: { accounts: { slug: string; name: string }[]; current: string }) {
  const router = useRouter()
  return (
    <select aria-label="Account" value={current} onChange={(e) => router.push(`/portal/${e.target.value}`)} className="w-auto min-w-40 border-line bg-[#1a1a1a] py-1 text-sm">
      {accounts.map((a) => <option key={a.slug} value={a.slug}>{a.name}</option>)}
    </select>
  )
}
