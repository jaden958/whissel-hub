import { shortUrl } from '@/lib/format'

// the client's logo, their website icon, or their initials
export function ClientLogo({ client, size = 36 }: { client: { name: string; logoUrl: string | null; website: string | null }; size?: number }) {
  const src = client.logoUrl || (client.website ? `https://www.google.com/s2/favicons?sz=128&domain=${encodeURIComponent(shortUrl(client.website).split('/')[0])}` : null)
  const style = { width: size, height: size }
  if (src) return <img src={src} alt="" style={style} className="flex-none rounded-lg bg-white object-contain p-0.5" loading="lazy" />
  const initials = client.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  return <span style={style} className="grid flex-none place-items-center rounded-lg bg-panel-2 text-xs font-bold text-muted">{initials}</span>
}
