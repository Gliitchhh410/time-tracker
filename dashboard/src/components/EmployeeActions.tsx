import { useContext, useId, useRef, useState, type ReactNode } from 'react'
import { Bell } from 'lucide-react'

import { PokeContext } from './pokeContext'

export function EmployeeActions({
  id,
  name,
  children,
}: {
  id: string
  name: string
  children: ReactNode
}) {
  const poke = useContext(PokeContext)
  const menu = useId()
  const popup = useRef<HTMLSpanElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [sending, setSending] = useState(false)
  function position() {
    const el = popup.current
    const rect = trigger.current?.getBoundingClientRect()
    if (!el || !rect) return
    el.style.left =
      Math.max(8, Math.min(rect.right + 10, window.innerWidth - el.offsetWidth - 8)) + 'px'
    el.style.top =
      Math.max(
        8,
        Math.min(
          rect.top + rect.height / 2 - el.offsetHeight / 2,
          window.innerHeight - el.offsetHeight - 8,
        ),
      ) + 'px'
  }
  return (
    <>
      <button
        type="button"
        className="employee-trigger"
        ref={trigger}
        popoverTarget={menu}
        aria-label={'Employee actions for ' + name}
      >
        {children}
      </button>
      <span
        ref={popup}
        id={menu}
        popover="auto"
        className="employee-popup"
        onToggle={(event) => {
          if (event.newState === 'open') {
            position()
            popup.current?.querySelector('button')?.focus()
          }
        }}
      >
        <strong>{name}</strong>
        <button
          type="button"
          disabled={sending}
          onClick={async () => {
            if (!poke || sending) return
            setSending(true)
            try {
              await poke(id, name)
            } finally {
              setSending(false)
              popup.current?.hidePopover()
              trigger.current?.focus({ preventScroll: true })
            }
          }}
        >
          <Bell aria-hidden="true" />
          {sending ? 'Sending…' : 'Poke employee'}
        </button>
      </span>
    </>
  )
}
