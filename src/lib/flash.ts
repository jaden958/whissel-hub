// adds ?ok=… or ?err=… to an address for the Toast to show, keeping any #section at the end
export function withFlash(path: string, key: 'ok' | 'err', msg: string) {
  const [p, hash] = path.split('#')
  return `${p}${p.includes('?') ? '&' : '?'}${key}=${encodeURIComponent(msg)}${hash ? `#${hash}` : ''}`
}
