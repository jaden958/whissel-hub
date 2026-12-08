import { redirect } from 'next/navigation'
import { getMe } from '@/lib/perm'

export default async function Home() {
  const me = await getMe()
  redirect(!me ? '/login' : me.agencyRole ? '/agency' : '/portal')
}
