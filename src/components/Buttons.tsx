'use client'
import { useFormStatus } from 'react-dom'
import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'

export function Submit({ children, className = 'btn btn-primary', confirm, name, value, formAction }: { children: ReactNode; className?: string; confirm?: string; name?: string; value?: string; formAction?: (fd: FormData) => void | Promise<void> }) {
  const { pending } = useFormStatus()
  return <button type="submit" name={name} value={value} formAction={formAction} className={className} disabled={pending}
    onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault() }}>{children}</button>
}

// a table row that opens a page when clicked anywhere (links inside still work on their own)
export function RowLink({ href, children, className = '' }: { href: string; children: ReactNode; className?: string }) {
  const router = useRouter()
  return <tr className={`rowlink ${className}`} onClick={(e) => { if ((e.target as HTMLElement).closest('a,button,select,input,label')) return; if (e.metaKey || e.ctrlKey) window.open(href, '_blank'); else router.push(href) }}>{children}</tr>
}

// submits its form as soon as the value changes (status dropdowns, checkboxes)
export function AutoSubmit({ children }: { children: ReactNode }) {
  return <span onChange={(e) => (e.target as HTMLInputElement).form?.requestSubmit()}>{children}</span>
}
