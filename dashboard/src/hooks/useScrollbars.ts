import { useEffect } from 'react'

export function useScrollbars() {
  useEffect(() => {
    const timers = new Map<HTMLElement, number>()
    let dragging = false
    const fade = (element: HTMLElement) => {
      window.clearTimeout(timers.get(element))
      timers.set(
        element,
        window.setTimeout(() => {
          if (!dragging) {
            element.classList.remove('scrolling')
            timers.delete(element)
          }
        }, 800),
      )
    }
    const updateHeader = () => {
      document.documentElement.classList.toggle('page-scrolled', window.scrollY > 0)
    }
    updateHeader()
    const onScroll = (event: Event) => {
      const element = event.target instanceof HTMLElement ? event.target : document.documentElement
      if (element === document.documentElement) updateHeader()
      element.classList.add('scrolling')
      fade(element)
    }
    const onDown = () => {
      dragging = true
    }
    const onUp = () => {
      dragging = false
      timers.forEach((_, element) => fade(element))
    }
    document.addEventListener('scroll', onScroll, true)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    return () => {
      document.documentElement.classList.remove('page-scrolled')
      timers.forEach((timer) => clearTimeout(timer))
      document.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
    }
  }, [])
}
