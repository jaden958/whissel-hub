import Link from 'next/link'
import type { ReactNode } from 'react'

export function Stat({ label, value, note, href }: { label: string; value: ReactNode; note?: ReactNode; href?: string }) {
  const inner = <><span>{label}</span><b>{value}</b>{note != null && <small>{note}</small>}</>
  return href ? <Link href={href} className="stat">{inner}</Link> : <div className="stat">{inner}</div>
}

// the arrow shows which way it moved; the colour shows whether that's good (invert: down is good, like cost per lead)
export function Change({ value, unit = '%', digits = 0, invert }: { value: number | null; unit?: string; digits?: number; invert?: boolean }) {
  if (value == null || !isFinite(value)) return null
  return <i className={`ml-1 text-[11px] not-italic ${Math.abs(value) < 0.5 ? 'text-muted' : (value > 0) !== !!invert ? 'up' : 'down'}`}>{value >= 0 ? '▲' : '▼'}{Math.abs(value).toFixed(digits)}{unit}</i>
}
