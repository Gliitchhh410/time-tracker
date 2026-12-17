import { useAttendanceFeed } from './useAttendanceFeed'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { Entry, LoginResponse, Profile, Shift, Summary } from '../../../shared/api'
import { api, isLoginResponse, isProfile, isProfileList, q } from '../services/api'
import { cairoLocalToIso, dateText, dayString, isoTime, timeText } from '../utils/time'
import { useClock } from './useClock'

import { loadPage, initialFilters, type Page } from '../services/workspace'
export function useDashboardController() {
  const { now, syncServerTime } = useClock()
  const [token, setToken] = useState(() => sessionStorage.getItem('tt.access') || '')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [page, setPage] = useState<Page>('Overview')
  const [dark, setDark] = useState(() => localStorage.getItem('tt.theme') === 'dark')
  const [employees, setEmployees] = useState<Profile[]>([])
  const [entries, setEntries] = useState<Entry[]>([])
  const [active, setActive] = useState<Entry[]>([])
  const [shifts, setShifts] = useState<Shift[] | null>(null)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [period, changePeriod] = useState<Summary['period']>('week')
  const today = dayString(new Date(now))
  const generation = useRef(0)
  const baseLoaded = useRef(0)
  const [filters, setFilters] = useState(initialFilters)
  const [total, setTotal] = useState(0)
  const [pendingCount, setPendingCount] = useState<number>()
  const [anchor, changeAnchor] = useState(today)
  function invalidateReport() {
    generation.current++
    setSummary(null)
    setError('')
  }
  function setPeriod(next: Summary['period']) {
    if (next === period) return
    invalidateReport()
    changePeriod(next)
  }
  function setAnchor(next: string) {
    if (next === anchor) return
    invalidateReport()
    if (page === 'Shift planner') setShifts(null)
    changeAnchor(next)
  }
  const [entry, setEntry] = useState<Entry | null>(null)
  const [shift, setShift] = useState<Shift | null>(null)
  const [createShift, setCreateShift] = useState(false)
  const [newShiftUser, setNewShiftUser] = useState('')
  const [newShiftDay, setNewShiftDay] = useState(today)
  const [note, setNote] = useState('')
  const fetchAll = useCallback(
    async (background = false) => {
      if (!token) return
      const current = ++generation.current
      setError('')
      if (!background) setBusy(true)
      try {
        if (
          !baseLoaded.current ||
          Date.now() - baseLoaded.current >= 60000 ||
          page === 'Shift planner'
        ) {
          const [who, staff] = await Promise.all([
            api<Profile>('/auth/me', token, {}, isProfile),
            api<Profile[]>('/employees', token, {}, isProfileList),
          ])
          if (who.role === 'employee') throw new Error('This account does not have manager access.')
          if (current !== generation.current) return
          setProfile(who)
          setEmployees(staff)
          baseLoaded.current = Date.now()
        }

        const result = await loadPage(token, page, anchor, period, filters)
        if (current !== generation.current) return
        setEntries(result.entries)
        setActive(result.active ?? [])
        setShifts(result.shifts)
        setSummary(result.summary)
        setPendingCount(result.pendingCount)
        setTotal(result.total)
        if (result.serverTime) syncServerTime(result.serverTime)
      } catch (e) {
        if (current !== generation.current) return
        const reason = e instanceof Error ? e.message : 'Could not load workspace'
        setError(reason)
        setLoginError(reason)
        if (e instanceof Error && /unauthor|token|expired/i.test(e.message)) {
          sessionStorage.removeItem('tt.access')
          baseLoaded.current = 0
          setToken('')
          setProfile(null)
        }
      } finally {
        if (current === generation.current) setBusy(false)
      }
    },
    [token, page, period, anchor, filters, syncServerTime],
  )
  const refreshAttendance = useCallback(() => fetchAll(true), [fetchAll])
  useAttendanceFeed(
    (page === 'Overview' || page === 'Time entries') && profile ? token : '',
    refreshAttendance,
  )
  useEffect(() => {
    if (!token) return
    const refresh = () => {
      if (!document.hidden) void fetchAll()
    }
    const timer = setTimeout(refresh, page === 'Time entries' && filters.search ? 180 : 0)
    const poll = setInterval(refresh, 60000)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      clearInterval(poll)
      window.removeEventListener('focus', refresh)
    }
  }, [token, fetchAll, page, filters.search])
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => setToast(''), 3000)
      return () => clearTimeout(id)
    }
  }, [toast])
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoginError('')
    setError('')
    setBusy(true)
    const data = new FormData(e.currentTarget)
    try {
      const result = await api<LoginResponse>(
        '/auth/login',
        undefined,
        {
          method: 'POST',
          body: JSON.stringify({
            email: data.get('email'),
            password: data.get('password'),
          }),
        },
        isLoginResponse,
      )
      if (result.profile.role === 'employee')
        throw new Error('This account does not have manager access.')
      sessionStorage.setItem('tt.access', result.access_token)
      setToken(result.access_token)
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Sign in failed')
    } finally {
      setBusy(false)
    }
  }
  function signOut() {
    generation.current++
    baseLoaded.current = 0
    setSummary(null)
    setEntry(null)
    setShift(null)
    setShifts(null)
    setCreateShift(false)
    setLoginError('')
    setAnchor(today)
    setPeriod('week')
    sessionStorage.removeItem('tt.access')
    setToken('')
    setProfile(null)
    setEntries([])
    setEmployees([])
    setPage('Overview')
    setFilters(initialFilters)
  }
  async function action(work: () => Promise<unknown>, success: string) {
    setError('')
    setBusy(true)
    try {
      await work()
      await fetchAll()
      setToast(success)
      setEntry(null)
      setShift(null)
      setCreateShift(false)
      setNote('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed')
    } finally {
      setBusy(false)
    }
  }
  async function saveEntry(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!entry) return
    const data = new FormData(e.currentTarget)
    await action(
      () =>
        api(`/time-entries/${entry.id}`, token, {
          method: 'PATCH',
          body: JSON.stringify({
            clock_in: cairoLocalToIso(String(data.get('clock_in'))),
            clock_out: cairoLocalToIso(String(data.get('clock_out'))),
            correction_note: note.trim(),
          }),
        }),
      'Correction saved',
    )
  }
  async function saveShift(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const payload = {
      user_id: String(data.get('user_id')),
      planned_start: isoTime(String(data.get('day')), String(data.get('start'))),
      planned_end: isoTime(String(data.get('day')), String(data.get('end'))),
      location: String(data.get('location')),
    }
    await action(
      () =>
        api(shift ? `/shifts/${shift.id}` : '/shifts', token, {
          method: shift ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        }),
      [
        shift ? 'Shift updated' : 'Shift added',
        employees.find((p) => p.id === payload.user_id)?.name,
        dateText(String(data.get('day')), {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }),
        timeText(payload.planned_start) + '–' + timeText(payload.planned_end) + ' Cairo',
      ].join(' · '),
    )
  }
  async function exportReport() {
    try {
      const r = await api<{ download_url: string; expires_at: string }>(
        `/reports/export?${q({ period, date: anchor })}`,
        token,
      )
      window.location.assign(r.download_url)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed')
    }
  }
  async function exportExcel() {
    if (!summary || exporting) return
    setExporting(true)
    try {
      const { downloadWorkbook } = await import('../workbook')
      await downloadWorkbook(summary)
    } catch {
      setError('Could not create the workbook. Try again or export CSV.')
    } finally {
      setExporting(false)
    }
  }
  async function poke(id: string, name: string) {
    try {
      await api(
        '/push/poke',
        token,
        { method: 'POST', body: JSON.stringify({ employee_id: id }) },
        (value): value is { sent: true } =>
          !!value && typeof value === 'object' && 'sent' in value && value.sent === true,
      )
      setToast('Poke sent to ' + name)
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Could not send the poke.')
    }
  }
  function navigate(next: Page) {
    if (next === page) return
    invalidateReport()
    setFilters(initialFilters)
    setEntries([])
    setShifts(null)
    setTotal(0)
    setPendingCount(undefined)
    if (next === 'Overview') {
      changePeriod('week')
      changeAnchor(today)
    }
    setPage(next)
  }
  function review(selected: Entry) {
    setEntry(selected)
    setNote(selected.correction_note || '')
  }
  function addShift(userId: string, date: string) {
    setShift(null)
    setNewShiftUser(userId)
    setNewShiftDay(date)
    setCreateShift(true)
  }
  function editShift(selected: Shift) {
    setShift(selected)
    setCreateShift(true)
  }
  async function cancelShift() {
    if (!shift || busy) return
    await action(
      () =>
        api('/shifts/' + shift.id, token, {
          method: 'PATCH',
          body: JSON.stringify({ cancel: true }),
        }),
      'Shift cancelled',
    )
  }
  async function approve() {
    if (entry)
      await action(
        () => api('/time-entries/' + entry.id + '/approve', token, { method: 'PATCH', body: '{}' }),
        'Entry approved',
      )
  }
  return {
    profile,
    page,
    navigate,
    dark,
    setDark,
    now,
    employees,
    entries,
    active,
    shifts,
    summary,
    exporting,
    error,
    toast,
    busy,
    loginError,
    period,
    setPeriod,
    today,
    anchor,
    setAnchor,
    fetchAll,
    login,
    signOut,
    exportReport,
    exportExcel,
    poke,
    history: { filters, setFilters, total },
    pendingCount,
    review,
    addShift,
    editShift,
    reviewDialog: entry
      ? { entry, note, setNote, save: saveEntry, approve, close: () => setEntry(null) }
      : null,
    shiftDialog: createShift
      ? {
          shift,
          initialUser: newShiftUser,
          initialDay: newShiftDay,
          save: saveShift,
          cancel: cancelShift,
          close: () => setCreateShift(false),
        }
      : null,
  }
}
