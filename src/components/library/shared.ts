'use client'
import { useCallback, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { uploadPhoto } from '@/actions/library'
import type { LibPhoto, LibTag } from '@/lib/libraryData'

export const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/avif'
export const MAX_FILES = 50, MAX_BYTES = 25 * 1024 * 1024
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

// "new from client" = a client upload nobody has tagged yet
export const isNew = (p: LibPhoto) => p.fromClient && !p.tagIds.length

export function filterPhotos(photos: LibPhoto[], tags: LibTag[], f: string, q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const name = new Map(tags.map((t) => [t.id, t.name]))
  return photos.filter((p) => {
    if (f === 'new' && !isNew(p)) return false
    if (f === 'untagged' && p.tagIds.length) return false
    if (f !== 'all' && f !== 'new' && f !== 'untagged' && !p.tagIds.includes(f)) return false
    if (!words.length) return true
    const text = `${p.tagIds.map((t) => name.get(t)).join(' ')} ${p.description} ${p.alt}`.toLowerCase()
    return words.every((w) => text.includes(w))
  })
}

// keep a value in the address bar (so a refresh keeps the filter, search or open photo)
export function useUrlState() {
  const router = useRouter(), path = usePathname(), params = useSearchParams()
  const set = useCallback((changes: Record<string, string | null>, push = false) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) { if (v) p.set(k, v); else p.delete(k) }
    const url = `${path}${p.size ? `?${p}` : ''}`
    if (push) router.push(url, { scroll: false }); else router.replace(url, { scroll: false })
  }, [params, path, router])
  return { params, set }
}

// sends photos one at a time (for progress), then refreshes the page and shows the toast
export function useUploader(clientId: string, opts: { itemId?: string; onDone?: (ids: string[]) => void } = {}) {
  const router = useRouter(), { set } = useUrlState()
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const upload = useCallback(async (list: FileList | File[], note?: string) => {
    const files = [...list]
    if (!files.length) return
    const failed: string[] = [], ids: string[] = []
    const take = files.slice(0, MAX_FILES)
    if (files.length > MAX_FILES) failed.push(`${files.length - MAX_FILES} over the limit of ${MAX_FILES} at a time`)
    setProgress({ done: 0, total: take.length })
    for (const [n, file] of take.entries()) {
      if (file.size > MAX_BYTES) failed.push(`${file.name}: over 25 MB`)
      else {
        const fd = new FormData()
        fd.set('file', file)
        if (note) fd.set('note', note)
        if (opts.itemId) fd.set('itemId', opts.itemId)
        try {
          const r = await uploadPhoto(clientId, fd)
          if (r.ok) ids.push(r.id); else failed.push(`${file.name}: ${r.why}`)
        } catch { failed.push(`${file.name}: the upload stopped`) }
      }
      setProgress({ done: n + 1, total: take.length })
    }
    setProgress(null)
    opts.onDone?.(ids)
    const added = ids.length ? `${plural(ids.length, 'photo')} added` : ''
    const bad = failed.length ? `${failed.length === 1 && !failed[0].includes(' at a time') ? '1 couldn’t' : `${failed.length} couldn’t`} be uploaded: ${failed.slice(0, 2).join('; ')}${failed.length > 2 ? '…' : ''}` : ''
    router.refresh()
    set(failed.length ? { err: [added, bad].filter(Boolean).join('. ') } : { ok: added })
  }, [clientId, opts, router, set])
  return { upload, progress }
}
