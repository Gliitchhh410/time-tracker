import { useCallback, useEffect, useState } from 'react'

export function useClock() {
  const [now, setNow] = useState(Date.now)
  const [offset, setOffset] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now() + offset), 1000)
    return () => window.clearInterval(timer)
  }, [offset])
  const syncServerTime = useCallback((serverTime: string) => {
    const next = Date.parse(serverTime) - Date.now()
    if (!Number.isNaN(next)) {
      setOffset(next)
      setNow(Date.now() + next)
    }
  }, [])
  return { now, syncServerTime }
}
