import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export default function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLElement>('input, button')?.focus()
    return () => previous?.focus()
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key !== 'Tab' || !panel.current) return
      const controls = Array.from(
        panel.current.querySelectorAll<HTMLElement>(
          'input:not(:disabled), select, textarea, button:not(:disabled)',
        ),
      ).filter((control) => control.getClientRects().length > 0)
      const first = controls[0],
        last = controls[controls.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first?.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [close])
  return (
    <div
      className="scrim fixed inset-0 z-[8] grid place-items-center p-5"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <section
        ref={panel}
        className="dialog relative max-h-[min(90vh,780px)] w-full max-w-[520px] overflow-auto"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <button className="icon close" onClick={close} aria-label="Close">
          <X />
        </button>
        <h2>{title}</h2>
        {children}
      </section>
    </div>
  )
}
