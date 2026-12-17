import {
  BarChart3,
  CalendarDays,
  Clock3,
  Download,
  LayoutDashboard,
  LogOut,
  Moon,
  Plus,
  Sun,
} from 'lucide-react'
import '@fontsource-variable/geist/index.css'
import './index.css'
import Health from './Health'
import { PokeContext } from './components/pokeContext'
import { EntryDialog } from './components/EntryDialog'
import { ShiftDialog } from './components/ShiftDialog'
import { AuthPage } from './components/AuthPage'
import { OverviewPanel } from './components/OverviewPanel'
import { EntriesPage } from './components/EntriesPage'
import { PlannerPage } from './components/PlannerPage'
import { ReportsPage } from './components/ReportsPage'

import { useScrollbars } from './hooks/useScrollbars'
import { useDashboardController } from './hooks/useDashboardController'
import { addDays, dateText, dayString, monday, timeText } from './utils/time'

import type { Page } from './services/workspace'
function App() {
  useScrollbars()
  const controller = useDashboardController()
  const {
    profile,
    page,
    navigate,
    dark,
    setDark,
    now,
    employees,
    entries,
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
    history,
    pendingCount,
    review,
    addShift,
    editShift,
    reviewDialog,
    shiftDialog,
  } = controller
  if (location.pathname === '/health') return <Health />
  if (!profile)
    return <AuthPage dark={dark} busy={busy} error={loginError || error} onSubmit={login} />
  const pages: Page[] = ['Overview', 'Time entries', 'Shift planner', 'Reports']
  const navIcons = [LayoutDashboard, Clock3, CalendarDays, BarChart3]
  const teamById = new Map(employees.map((p) => [p.id, p]))
  const entriesToday = entries.filter((e) => dayString(new Date(e.clock_in)) === today)
  const open = entries
    .filter((e) => !e.clock_out)
    .map((e) => ({
      ...e,
      net_seconds: Math.floor(
        (now -
          Date.parse(e.clock_in) -
          e.breaks.reduce(
            (n, b) => n + (b.end_at ? Date.parse(b.end_at) : now) - Date.parse(b.start_at),
            0,
          )) /
          1000,
      ),
    }))
  // Match reports: overnight work belongs to the Cairo clock-in date.
  const weekStart = monday(today)
  const daily = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
    .filter((date) => date <= today)
    .map((date) => ({
      date,
      seconds:
        (summary?.rows ?? [])
          .filter((row) => row.date === date)
          .reduce((sum, row) => sum + row.net_seconds, 0) +
        open
          .filter((e) => dayString(new Date(e.clock_in)) === date)
          .reduce((sum, e) => sum + Math.max(0, e.net_seconds), 0),
    }))
  const pending = entries.filter((e) => e.status === 'pending' && !!e.clock_out)
  const staffName = (id: string) => teamById.get(id)?.name || 'Unknown employee'
  const employeesSorted = [...employees].sort((a, b) => a.name.localeCompare(b.name))
  const title = page === 'Overview' ? 'Daily register' : page
  return (
    <div className={`app min-h-dvh ${dark ? 'dark' : ''}`}>
      <nav className="sidebar flex flex-col">
        <div className="brand">
          <img src="/hourglass.png" alt="Time Tracker" />
        </div>
        <small className="nav-caption">WORKSPACE</small>
        {pages.map((p, i) => {
          const Icon = navIcons[i]
          return (
            <button
              key={p}
              aria-current={page === p ? 'page' : undefined}
              onClick={() => navigate(p)}
            >
              <Icon />
              {p}
            </button>
          )
        })}
        <div className="nav-bottom">
          <button
            onClick={() =>
              setDark((v) => {
                localStorage.setItem('tt.theme', v ? 'light' : 'dark')
                return !v
              })
            }
          >
            {dark ? <Sun /> : <Moon />}Appearance
          </button>
          <button onClick={signOut}>
            <LogOut />
            Sign out
          </button>
          <div className="account">
            <span className="avatar" aria-hidden="true" />
            <div>
              {profile.name}
              <small>{profile.role}</small>
            </div>
          </div>
        </div>
      </nav>
      <main className="workspace min-w-0">
        <header className="top flex items-center">
          <span>Cairo HQ</span>
          <span className="push">
            {busy ? 'Syncing…' : 'Now  ' + timeText(new Date(now).toISOString())}
          </span>
        </header>
        <PokeContext.Provider value={controller.poke}>
          <div className="content mx-auto w-full min-w-0">
            <header className="page-title flex items-end justify-between">
              <div>
                <h1>{title}</h1>
                <p>
                  {page === 'Overview'
                    ? dateText(today, {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : page === 'Time entries'
                      ? 'Review and approve recorded hours'
                      : page === 'Shift planner'
                        ? 'Schedule your team’s work week'
                        : 'Hours, overtime and attendance'}
                </p>
              </div>
              {page === 'Shift planner' && (
                <button
                  className="primary"
                  disabled={shifts === null}
                  onClick={() => addShift(employeesSorted[0]?.id || '', anchor)}
                >
                  <Plus />
                  Add shift
                </button>
              )}
              {(page === 'Reports' || page === 'Overview') && (
                <div className="export-actions">
                  <button
                    className="secondary"
                    disabled={!summary || exporting}
                    onClick={() => void exportExcel()}
                  >
                    <Download />
                    {exporting ? 'Preparing…' : 'Export Excel'}
                  </button>
                  <button
                    className="secondary"
                    disabled={!summary}
                    onClick={() => void exportReport()}
                  >
                    <Download />
                    Export CSV
                  </button>
                </div>
              )}
            </header>
            {error && (
              <div className="notice error" role="alert">
                {error}
                <button className="link" onClick={() => void fetchAll()}>
                  Retry
                </button>
              </div>
            )}
            {page === 'Overview' && (
              <OverviewPanel
                today={today}
                entriesToday={entriesToday}
                open={open}
                pending={pending}
                pendingCount={pendingCount}
                loading={busy && entries.length === 0}
                employees={employees}
                summary={summary}
                daily={daily}
                staffName={staffName}
                onSelect={review}
                onShowEntries={() => navigate('Time entries')}
              />
            )}
            {page === 'Time entries' && (
              <EntriesPage
                {...history}
                active={controller.active}
                entries={entries}
                employees={employees}
                onSelect={review}
                loading={busy}
              />
            )}
            {page === 'Shift planner' && (
              <PlannerPage
                shifts={shifts ?? []}
                employees={employeesSorted}
                today={today}
                anchor={anchor}
                setAnchor={setAnchor}
                onAdd={addShift}
                onEdit={editShift}
                loading={shifts === null && !error}
                failed={shifts === null && !!error}
              />
            )}
            {page === 'Reports' && (
              <ReportsPage
                period={period}
                setPeriod={setPeriod}
                anchor={anchor}
                setAnchor={setAnchor}
                summary={summary}
                error={error}
                employees={employees}
              />
            )}
          </div>
        </PokeContext.Provider>
      </main>
      {reviewDialog && (
        <EntryDialog
          {...reviewDialog}
          name={reviewDialog.entry.employee_name || staffName(reviewDialog.entry.user_id)}
          busy={busy}
          error={error}
        />
      )}
      {shiftDialog && (
        <ShiftDialog {...shiftDialog} employees={employeesSorted} busy={busy} error={error} />
      )}
      {toast && (
        <div className="toast fixed right-6 bottom-6 z-[5]" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
export default App
