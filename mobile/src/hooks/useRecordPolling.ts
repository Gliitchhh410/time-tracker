import { isShifts, isPage } from '../services/responses'
import { useEffect, useRef } from 'react'
import { AppState, Platform } from 'react-native'
import type { Dispatch, MutableRefObject, SetStateAction } from 'react'
import type { EmployeePage, Shift } from '../../../shared/api'
import { ApiError, request } from '../services/api'

export function useRecordPolling({
  token,
  demo,
  tab,
  start,
  end,
  refreshing,
  busy,
  page,
  version,
  setShifts,
  setPage,
  onUnauthorized,
  onServerTime,
}: {
  token: string
  demo: boolean
  tab: number
  start: string
  end: string
  refreshing: boolean
  busy: boolean
  page: EmployeePage | null
  version: MutableRefObject<number>
  setShifts: Dispatch<SetStateAction<Shift[]>>
  setPage: Dispatch<SetStateAction<EmployeePage | null>>
  onUnauthorized: (error: ApiError) => void
  onServerTime: (serverTime: string) => void
}) {
  const latest = useRef({ onUnauthorized, onServerTime })
  latest.current = { onUnauthorized, onServerTime }
  useEffect(() => {
    if (!token || demo || tab === 3 || refreshing || busy || !page) return
    let disposed = false
    let pending = false
    async function syncRecords() {
      if (pending || AppState.currentState !== 'active') return
      pending = true
      const current = version.current
      try {
        // Managers can update the schedule and clock record while this app is open.
        const [nextShifts, nextPage] = await Promise.all([
          request(isShifts, '/shifts/my?from=' + start + '&to=' + end, token),
          request(isPage, '/time-entries/my?from=' + start + '&to=' + end + '&limit=100', token),
        ])
        if (!disposed && current === version.current) {
          setShifts((old) =>
            JSON.stringify(old) === JSON.stringify(nextShifts) ? old : nextShifts,
          )
          setPage((old) => (JSON.stringify(old) === JSON.stringify(nextPage) ? old : nextPage))
          latest.current.onServerTime(nextPage.server_time)
        }
      } catch (error) {
        if (
          !disposed &&
          current === version.current &&
          error instanceof ApiError &&
          error.status === 401
        )
          latest.current.onUnauthorized(error)
      } finally {
        pending = false
      }
    }
    const timer = setInterval(syncRecords, 15000)
    if (Platform.OS === 'web') window.addEventListener('focus', syncRecords)
    return () => {
      disposed = true
      clearInterval(timer)
      if (Platform.OS === 'web') window.removeEventListener('focus', syncRecords)
    }
  }, [token, demo, tab, start, end, refreshing, busy, page, version, setShifts, setPage])
}
