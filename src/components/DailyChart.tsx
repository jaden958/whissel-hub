'use client'
import { useState } from 'react'

// one series per day: 2px line over a light wash, with a crosshair and tooltip on hover
export function DailyChart({ points, label, format = (v) => v.toLocaleString('en-CA') }: { points: [string, number][]; label: string; format?: (v: number) => string }) {
  const [hover, setHover] = useState<number | null>(null)
  if (points.length < 2) return <p className="sm">Not enough days of data yet.</p>
  const W = 800, H = 200, P = 6, vals = points.map((p) => p[1]), max = Math.max(...vals, 1)
  const x = (i: number) => P + (i / (points.length - 1)) * (W - 2 * P), y = (v: number) => H - 18 - (v / max) * (H - 36)
  const line = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })
  const h = hover == null ? null : points[hover]
  return (
    <div className="relative">
      <span className="absolute top-0 left-0 text-[11px] text-muted">{format(max)}</span>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-52 w-full" preserveAspectRatio="none" role="img" aria-label={`${label} per day`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setHover(Math.max(0, Math.min(points.length - 1, Math.round(((e.clientX - r.left) / r.width) * (points.length - 1))))) }}>
        {[0.25, 0.5, 0.75, 1].map((f) => <line key={f} x1={0} x2={W} y1={y(max * f)} y2={y(max * f)} stroke="#2e2e2e" strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
        <path d={`${line}L${x(points.length - 1)},${H - 18}L${x(0)},${H - 18}Z`} fill="var(--color-orange)" opacity={0.12} />
        <path d={line} fill="none" stroke="var(--color-orange)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={0} y2={H - 18} stroke="#777" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
      </svg>
      {h && hover != null && <div className="pointer-events-none absolute top-2 rounded-md bg-black/85 px-2.5 py-1.5 text-xs shadow-lg ring-1 ring-line" style={{ left: `clamp(0px, calc(${(hover / (points.length - 1)) * 100}% - 50px), calc(100% - 110px))` }}><div className="text-muted">{day(h[0])}</div><b>{format(h[1])}</b> {label.toLowerCase()}</div>}
      <div className="mt-1 flex justify-between text-[11px] text-muted"><span>{day(points[0][0])}</span><span>{day(points[points.length - 1][0])}</span></div>
    </div>
  )
}
