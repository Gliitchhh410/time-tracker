import { AppState } from 'react-native'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Entry, Shift } from '../../../shared/api'
import { demoWeek, type Demo } from '../services/demo'
import { request, ApiError } from '../services/api'
import { isPage, isShifts } from '../services/responses'
import { add } from '../shared/utils/clock'

interface Records {
  shifts: Shift[]
  entries: Entry[]
}
interface WeekQuery {
  demo: Demo | null
  token: string
  history: boolean
  start: string
  today: string
  offset: number
  onError: (error: unknown) => void
}

// Keep the clock and reminders on the current week while browsing other dates.
export function useWeekRecords({ demo, token, history, start, today, offset, onError }: WeekQuery) {
  const cache = useRef(new Map<string, Records>())
  const [loaded, setLoaded] = useState<{ key: string; records: Records }>()
  const [retry, setRetry] = useState(0)
  const [pulling, setPulling] = useState(false)
  const handler = useRef(onError)
  handler.current = onError
  const key = (history ? 'history' : 'shifts') + start
  const local = useMemo(() => {
    if (!demo || !offset) return
    const data = demoWeek(demo, start, today)
    return { entries: data.page.items, shifts: data.shifts }
  }, [demo, start, today, offset])
  useEffect(() => {
    cache.current.clear()
    setLoaded(undefined)
  }, [token, demo])
  useEffect(() => {
    if (!offset || demo || !token) {
      setPulling(false)
      return
    }
    const controller = new AbortController()
    const { signal } = controller
    let fetching = false
    async function load(background = false) {
      if (fetching || signal.aborted) return
      fetching = true
      const query = '?from=' + start + '&to=' + add(start, 7)
      try {
        const records: Records = history
          ? {
              entries: (
                await request(
                  isPage,
                  '/time-entries/my' + query + '&limit=100',
                  token,
                  'GET',
                  undefined,
                  signal,
                )
              ).items,
              shifts: [],
            }
          : {
              shifts: await request(
                isShifts,
                '/shifts/my' + query,
                token,
                'GET',
                undefined,
                signal,
              ),
              entries: [],
            }
        if (signal.aborted) return
        const data = cache.current
        data.delete(key)
        if (data.size >= 8) data.delete(data.keys().next().value!)
        data.set(key, records)
        setLoaded({ key, records })
      } catch (error) {
        if (!signal.aborted && (!background || (error instanceof ApiError && error.status === 401)))
          handler.current(error)
      } finally {
        fetching = false
        if (!signal.aborted) setPulling(false)
      }
    }
    // Coalesce fast arrow presses before issuing a request.
    const timer = setTimeout(() => void load(), 80)
    const poll = setInterval(() => {
      if (AppState.currentState === 'active') void load(true)
    }, 15000)
    return () => {
      clearInterval(poll)
      clearTimeout(timer)
      controller.abort()
    }
  }, [demo, token, key, offset, history, start, retry])
  const records = local ?? (loaded?.key === key ? loaded.records : cache.current.get(key))
  return {
    records,
    pulling,
    refreshWeek: () => {
      if (!demo) {
        setPulling(true)
        setRetry((n) => n + 1)
      }
    },
  }
}
