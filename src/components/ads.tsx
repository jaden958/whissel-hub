import { money, PLAT } from '@/lib/format'

// daily spend as thin bars, the last day in full orange; hover a bar for its day and amount
export function SpendBars({ daily, currency, height = 46 }: { daily: [string, number][]; currency: string; height?: number }) {
  if (!daily.length) return null
  const W = 300, H = height, n = daily.length, max = Math.max(...daily.map((d) => d[1]), 1), w = W / n
  const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block w-full" style={{ height: H }} role="img" aria-label={`Daily spend, ${day(daily[0][0])} to ${day(daily[n - 1][0])}: highest ${money(max, currency)}`}>
      {daily.map(([d, v], k) => { const h = Math.max(1.5, (v / max) * (H - 2))
        return <rect key={d} x={k * w + 0.75} y={H - h} width={Math.max(1, w - 1.5)} height={h} rx={1.5} fill={k === n - 1 ? 'var(--color-orange)' : '#f7a86f'} opacity={k === n - 1 ? 1 : 0.55}><title>{`${day(d)}: ${money(v, currency)}`}</title></rect> })}
    </svg>
  )
}

export const PlatformChip = ({ platform, ads, on }: { platform: string; ads?: number; on: boolean }) => (
  <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${on ? 'bg-green-bg text-green' : 'bg-panel-2 text-muted'}`} title={on ? `${PLAT[platform]}: ${ads ?? 0} ads running` : `${PLAT[platform]}: connected, nothing running`}>
    <i className={`size-1.5 rounded-full ${on ? 'bg-green' : 'bg-muted'}`} />{PLAT[platform]}{on && ads ? <b className="text-ink">{ads}</b> : null}
  </span>
)

// a placeholder square for an ad without a thumbnail, in its platform's letter
export const AdThumb = ({ thumb, platform }: { thumb?: string; platform: string }) => thumb
  ? <img src={thumb} alt="" loading="lazy" className="size-10 flex-none rounded-md object-cover" />
  : <span className="grid size-10 flex-none place-items-center rounded-md bg-panel-2 text-sm font-bold text-muted">{PLAT[platform]?.[0] ?? '?'}</span>
