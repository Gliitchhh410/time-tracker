import { Wallpaper } from '../../shared/ui/Wallpaper'
import { ScrollArea } from '../../shared/ui/ScrollArea'
import { useWeekRecords } from '../../hooks/useWeekRecords'
import { isShifts, isPage, isProfile, isClock } from '../../services/responses'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  AppState,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  View,
  useColorScheme,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { useProfileActions } from '../../hooks/useProfileActions'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  useFonts,
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
} from '@expo-google-fonts/geist'
import { dateKey, add } from '../../shared/utils/clock'
import { Action, Header } from '../../shared/ui/Controls'
import { Slide } from '../../shared/ui/Motion'
import { palette, type } from '../../shared/theme'
import { useRecordPolling } from '../../hooks/useRecordPolling'
import { useReminderScheduling } from '../../hooks/useReminderScheduling'
import { useManagerPokes } from '../../hooks/useManagerPokes'
import { useEmployeeSession } from '../../hooks/useEmployeeSession'
import { useEmployeeAuthLinks } from '../../hooks/useEmployeeAuthLinks'
import { Week } from './Week'
import type { Shift, EmployeePage as Page } from '../../../../shared/api'
import { Account } from './Account'
import { ApiError, request } from '../../services/api'
import ClockScreen from './ClockScreen'
import { ProfileScreen } from './ProfileScreen'
import { EmployeeTabs } from './EmployeeTabs'
import { LoadingSkeleton } from './LoadingSkeleton'
import { demoAction, demoWeek, saveDemo, type Demo } from '../../services/demo'
const tabs = ['Clock', 'Shifts', 'History', 'Profile']
const monday = (date: string) => add(date, -((new Date(date).getUTCDay() + 6) % 7))
export default function EmployeeApp() {
  const [demo, setDemo] = useState<Demo | null>(null)
  const [notice, setNotice] = useState('')
  const [fonts] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold })
  const [recovery, recover] = useState('')
  const [tab, go] = useState(0),
    [week, move] = useState(0),
    [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [refreshing, setRefreshing] = useState(false)
  const [now, tick] = useState(Date.now),
    offset = useRef(0),
    version = useRef(0)
  const {
    session,
    ready,
    login,
    setSession,
    clear: clearSession,
  } = useEmployeeSession(now, () => signOut())
  const [page, setPage] = useState<Page | null>(null),
    [shifts, setShifts] = useState<Shift[]>([])
  const [dark, theme] = useState(useColorScheme() === 'dark')
  const c = palette(dark),
    today = dateKey(now),
    start = monday(today),
    visibleStart = add(start, 7 * week),
    end = add(start, 7)
  const token = session?.access_token ?? '',
    profile = demo?.profile ?? session?.profile
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null)
  function showDemo(next: Demo) {
    const local = demoWeek(next, start, today)
    setPage(local.page)
    setShifts(local.shifts)
    setDemo(next)
  }
  async function updateDemo(next: Demo) {
    await saveDemo(next)
    showDemo(next)
  }
  function signOut() {
    version.current++
    void unregisterPush()
    if (!demo) void clearSession()
    setDemo(null)
    setNotice('')
    offset.current = 0
    setRefreshing(false)
    setSession(null)
    setPage(null)
    setShifts([])
    go(0)
    move(0)
    fail('')
    if (!demo && Platform.OS !== 'web')
      void import('expo-notifications')
        .then((n) => n.cancelAllScheduledNotificationsAsync())
        .catch(() => {})
  }
  useEmployeeAuthLinks({
    onRecovery: (token) => {
      signOut()
      recover(token)
    },
    onNotice: setNotice,
  })
  useEffect(() => {
    void AsyncStorage.getItem('tt.color').then((choice) => {
      if (choice) theme(choice === 'dark')
    })
  }, [])
  useEffect(() => {
    const timer = setInterval(() => {
      const time = Date.now() + offset.current
      if (tab === 0 || dateKey(time) !== today || (session && time >= session.expires_at * 1000))
        tick(time)
    }, 1000)
    return () => clearInterval(timer)
  }, [tab, today, session])
  useLayoutEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false })
  }, [tab])
  async function refresh() {
    if (demo) {
      showDemo(demo)
      fail('')
      return
    }
    if (!token) return
    const v = ++version.current
    setRefreshing(true)
    fail('')
    try {
      const query = '?from=' + start + '&to=' + end
      const [list, entries, user] = await Promise.all([
        request(isShifts, '/shifts/my' + query, token),
        request(isPage, '/time-entries/my' + query + '&limit=100', token),
        request(isProfile, '/auth/me', token),
      ])
      if (v !== version.current) return
      offset.current = Date.parse(entries.server_time) - Date.now()
      tick(Date.now() + offset.current)
      setShifts(list)
      setPage(entries)
      setSession((s) => (s ? { ...s, profile: user } : null))
    } catch (e) {
      if (v === version.current) handleError(e)
    } finally {
      if (v === version.current) setRefreshing(false)
    }
  }
  function handleError(e: unknown) {
    if (e instanceof ApiError && e.status === 401) {
      signOut()
      return
    }
    fail(e instanceof Error ? e.message : 'Unable to connect. Try again.')
  }
  const { records, pulling, refreshWeek } = useWeekRecords({
    demo,
    token,
    history: tab === 2,
    start: visibleStart,
    today,
    offset: week,
    onError: handleError,
  })
  function reload() {
    fail('')
    if (week) refreshWeek()
    else void refresh()
  }
  useRecordPolling({
    token,
    demo: !!demo,
    tab,
    start,
    end,
    refreshing,
    busy,
    page,
    version,
    setShifts,
    setPage,
    onUnauthorized: handleError,
    onServerTime: (serverTime) => {
      offset.current = Date.parse(serverTime) - Date.now()
    },
  })
  useEffect(() => {
    if (!token && !demo) return
    void refresh()
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh()
    })
    return () => {
      version.current++
      sub.remove()
    }
  }, [token, start, today, demo])
  const entry =
    page?.open_entry ?? page?.items.find((e) => dateKey(Date.parse(e.clock_in)) === today) ?? null
  const shift =
    entry?.shift ?? shifts.find((s) => dateKey(Date.parse(s.planned_start)) === today) ?? null
  async function act(path: string, method: string, body: object) {
    if (busy) return
    wait(true)
    fail('')
    version.current++
    try {
      if (demo) {
        await updateDemo(demoAction(demo, path))
        return
      }
      const result = await request(isClock, path, token, method, body)
      offset.current = Date.parse(result.server_time) - Date.now()
      tick(Date.now() + offset.current)
      setPage((p) =>
        p
          ? {
              ...p,
              open_entry: result.entry.clock_out ? null : result.entry,
              items: [result.entry, ...p.items.filter((e) => e.id !== result.entry.id)],
            }
          : p,
      )
    } catch (e) {
      await refresh()
      handleError(e)
    } finally {
      wait(false)
      setRefreshing(false)
    }
  }
  const { reminders, photo, toggle, unregisterPush, remotePushEnabled } = useProfileActions({
    session,
    demo,
    login,
    updateDemo,
    wait,
    fail,
    handleError,
  })
  const reminder = useReminderScheduling({
    demo: !!demo,
    profile: profile ?? null,
    reminders,
    shifts,
    entry,
    page,
    remotePushEnabled,
    onError: handleError,
  })
  useManagerPokes(demo ? undefined : session?.access_token, reminder.deliver)
  const navigate = useCallback((i: number) => {
    if (i === 0) tick(Date.now() + offset.current)
    move(0)
    go(i)
    fail('')
  }, [])
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Wallpaper dark={dark} />
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={{ flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
        {!ready || !fonts ? (
          <ActivityIndicator color={c.accent} />
        ) : !profile || recovery ? (
          <Account
            key={recovery}
            c={c}
            login={login}
            recovery={recovery}
            clearRecovery={() => recover('')}
            notice={notice}
          />
        ) : (
          <>
            <Slide index={tab} amount={12} ms={200} flex>
              {tab !== 0 && <Header c={c} title={tabs[tab]} />}
              {!!error && (
                <View style={{ paddingHorizontal: 21 }}>
                  <Text accessibilityRole="alert" style={type(c.accent)}>
                    {error}
                  </Text>
                  <Action c={c} label="Retry" press={reload} />
                </View>
              )}
              <ScrollArea
                indicatorColor={c.mute}
                ref={scroll}
                contentContainerStyle={{
                  flexGrow: 1,
                  paddingBottom: tab === 1 || tab === 2 ? 14 : 0,
                }}
                refreshControl={
                  <RefreshControl
                    tintColor={c.accent}
                    refreshing={week ? pulling : refreshing}
                    onRefresh={reload}
                  />
                }
              >
                {!page && tab === 0 ? (
                  error ? null : (
                    <LoadingSkeleton c={c} layout="clock" />
                  )
                ) : tab === 0 ? (
                  <ClockScreen
                    profile={profile}
                    shift={shift}
                    entry={entry}
                    now={now}
                    dark={dark}
                    busy={busy || refreshing}
                    onAction={act}
                    rule={page?.break_rules[0]}
                    onHistory={() => navigate(2)}
                    onShifts={() => navigate(1)}
                  />
                ) : tab === 3 ? (
                  <ProfileScreen
                    c={c}
                    profile={profile}
                    shift={shift}
                    email={session?.email}
                    demo={!!demo}
                    dark={dark}
                    reminders={reminders}
                    remotePushEnabled={remotePushEnabled}
                    busy={busy}
                    onPhoto={photo}
                    onAppearance={() => {
                      theme(!dark)
                      void AsyncStorage.setItem('tt.color', dark ? 'light' : 'dark')
                    }}
                    onReminder={(index) => void toggle(index)}
                    onTest={reminder.test}
                    onResetDemo={() =>
                      void updateDemo({ ...demo!, entry: null })
                        .then(() => navigate(0))
                        .catch(handleError)
                    }
                    onSignOut={signOut}
                  />
                ) : (
                  <Week
                    c={c}
                    offset={week}
                    start={visibleStart}
                    pending={!error && (week ? !records : !page)}
                    today={today}
                    move={(n) => {
                      fail('')
                      move((w) => w + n)
                    }}
                    history={tab === 2}
                    shifts={week ? (records?.shifts ?? []) : shifts}
                    entries={week ? (records?.entries ?? []) : (page?.items ?? [])}
                  />
                )}
              </ScrollArea>
            </Slide>
            <EmployeeTabs tab={tab} onSelect={navigate} dark={dark} />
            {reminder.alert && (
              <View
                style={{
                  position: 'absolute',
                  top: 12,
                  left: 16,
                  right: 16,
                  backgroundColor: c.soft,
                  borderColor: c.accent,
                  borderWidth: 1,
                  borderRadius: 12,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <View accessibilityRole="alert" style={{ flex: 1, gap: 4 }}>
                  <Text style={type(c.accent, 14, 6)}>Time Tracker</Text>
                  <Text style={type(c.ink, 16, 5)}>{reminder.alert.title}</Text>
                </View>
                <Action c={c} label="Dismiss" press={reminder.dismiss} />
              </View>
            )}
          </>
        )}
      </View>
    </SafeAreaView>
  )
}
