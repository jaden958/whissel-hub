import type { ReactNode } from 'react'
export function PageHead({ title, children, note }: { title: ReactNode; children?: ReactNode; note?: ReactNode }) {
  return (
    <>
      <div className="mb-5 flex min-h-[52px] flex-wrap items-center justify-between gap-4"><h1>{title}</h1>{children && <div className="flex flex-wrap items-center gap-2.5">{children}</div>}</div>
      {note}
    </>
  )
}
