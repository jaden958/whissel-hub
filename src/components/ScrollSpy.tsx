'use client'
import { useEffect } from 'react'

// Highlights the link in a strategy page's section menu for the section being read.
// Sections have id="s-…" and the menu links point at "#s-…".
export function ScrollSpy({ nav = '.strat-nav' }: { nav?: string }) {
  useEffect(() => {
    const menu = document.querySelector(nav)
    const sections = [...document.querySelectorAll<HTMLElement>('section[id^="s-"]')]
    if (!menu || !sections.length) return
    const links = new Map([...menu.querySelectorAll<HTMLAnchorElement>('a[href^="#s-"]')].map((a) => [a.getAttribute('href')!.slice(1), a]))
    let current = ''
    const update = () => {
      // the last section whose top has passed a line near the top of the screen
      const line = window.innerHeight * 0.25
      let id = sections[0].id
      for (const s of sections) { if (s.getBoundingClientRect().top <= line) id = s.id; else break }
      if (id === current) return
      links.get(current)?.classList.remove('active'); links.get(current)?.removeAttribute('aria-current')
      const a = links.get(id)
      if (a) {
        a.classList.add('active'); a.setAttribute('aria-current', 'location')
        // keep the highlighted link visible inside the menu (only the menu scrolls, never the page)
        const m = menu as HTMLElement
        if (m.scrollHeight > m.clientHeight) {
          const top = a.offsetTop // the menu is sticky (positioned), so this is measured from its top
          if (top < m.scrollTop) m.scrollTop = top - 8
          else if (top + a.offsetHeight > m.scrollTop + m.clientHeight) m.scrollTop = top + a.offsetHeight - m.clientHeight + 8
        }
      }
      current = id
    }
    let frame = 0
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll) }
  }, [nav])
  return null
}
