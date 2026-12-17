import { useEffect, useRef, useState } from 'react'
import { Animated, Image, Text, View } from 'react-native'
import { UserRound } from 'lucide-react-native'
import { Geist_500Medium, Geist_600SemiBold } from '@expo-google-fonts/geist'
import { useFonts } from 'expo-font'
import { palette } from '../../shared/theme'
import { useReducedMotion as useReduced } from '../../hooks/useReducedMotion'
import { timer } from '../../shared/utils/clock'
import type {
  Profile as ClockProfile,
  Shift as ClockShift,
  Entry as ClockEntry,
} from '../../../../shared/api'
import { logo } from '../../shared/theme'
import { ClockTimeline } from './ClockTimeline'
import { clockStyles as s } from './clockStyles'
import { ClockActions } from './ClockActions'
type Props = {
  profile: ClockProfile | null
  shift: ClockShift | null
  entry: ClockEntry | null
  now: number
  dark: boolean
  rule?: { min_work_minutes: number; required_break_minutes: number }
  busy: boolean
  onAction: (path: string, method: string, body: object) => void
  onHistory: () => void
  onShifts: () => void
}

const formatTime = (value: string) =>
  new Date(value).toLocaleTimeString('en-GB', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
  })
const formatDate = (value: number) =>
  new Date(value).toLocaleDateString('en-US', {
    timeZone: 'Africa/Cairo',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

export default function ClockScreen({
  profile,
  shift,
  entry,
  now,
  dark,
  busy,
  rule,
  onAction,
  onHistory,
  onShifts,
}: Props) {
  const [fontsReady] = useFonts({ Geist_500Medium, Geist_600SemiBold })
  const [confirm, setConfirm] = useState(false)
  const reduced = useReduced()
  const stateMotion = useRef(new Animated.Value(1)).current
  const ink = dark ? '#FAF1E6' : '#281B17'
  const muted = dark ? '#C0AFA2' : '#75675F'
  const red = dark ? '#EEA69E' : '#831B2A'
  const line = dark ? '#50453F' : '#D7CBC0'
  const activeBreak = entry?.breaks.find((item) => !item.end_at)
  const breaksTaken =
    entry?.breaks.reduce(
      (sum, item) =>
        sum +
        Math.max(0, (item.end_at ? Date.parse(item.end_at) : now) - Date.parse(item.start_at)),
      0,
    ) || 0
  const done = Boolean(entry?.clock_out)
  const netMs = entry
    ? done
      ? entry.net_seconds * 1000
      : Math.max(0, now - Date.parse(entry.clock_in) - breaksTaken)
    : 0
  const required = rule?.required_break_minutes ?? 30
  const due = netMs >= (rule?.min_work_minutes ?? 360) * 60000 && breaksTaken < required * 60000
  const state = activeBreak
    ? 'On break'
    : entry
      ? done
        ? entry.status[0]!.toUpperCase() + entry.status.slice(1)
        : 'Working'
      : 'Not clocked in'
  useEffect(() => {
    stateMotion.stopAnimation()
    if (reduced) {
      stateMotion.setValue(1)
      return
    }
    stateMotion.setValue(0.35)
    Animated.timing(stateMotion, { toValue: 1, duration: 220, useNativeDriver: true }).start()
  }, [state, reduced, stateMotion])
  const c = palette(dark)
  return (
    <View style={s.root}>
      <View style={[s.mast, { borderBottomColor: ink }]}>
        <Text
          numberOfLines={1}
          style={{
            color: ink,
            fontSize: 15,
            flex: 1,
            fontFamily: fontsReady ? 'Geist_500Medium' : undefined,
          }}
        >
          {shift?.location || 'Today'}
        </Text>
        <Image
          source={logo}
          style={{ width: 27, height: 27, tintColor: ink }}
          accessibilityLabel="Time Tracker"
        />
        <Text
          style={{
            color: ink,
            fontSize: 15,
            textAlign: 'right',
            flex: 1,
            fontVariant: ['tabular-nums'],
            fontFamily: fontsReady ? 'Geist_500Medium' : undefined,
          }}
        >
          Now{' '}
          {new Date(now).toLocaleTimeString('en-GB', {
            timeZone: 'Africa/Cairo',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Text>
      </View>
      <View style={[s.date, { borderBottomColor: ink }]}>
        <Text
          style={{
            color: ink,
            fontSize: 32,
            letterSpacing: -1.1,
            fontFamily: fontsReady ? 'Geist_600SemiBold' : undefined,
          }}
        >
          {formatDate(now).split(',')[0]}
        </Text>
        <Text style={{ color: ink, fontSize: 16, fontFamily: 'Geist_500Medium' }}>
          {new Date(now).toLocaleDateString('en-US', {
            timeZone: 'Africa/Cairo',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          })}
        </Text>
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: 3,
            borderTopWidth: 1,
            borderBottomWidth: 1,
            borderColor: ink,
          }}
        />
      </View>
      <Animated.View style={[s.person, { borderBottomColor: ink, opacity: stateMotion }]}>
        {profile?.avatar_path ? (
          <Image
            source={{ uri: profile.avatar_path }}
            style={[s.portrait, { backgroundColor: dark ? '#3E2A28' : '#F0E9DF' }]}
          />
        ) : (
          <View style={[s.portrait, { backgroundColor: dark ? '#3E2A28' : '#F0E9DF' }]}>
            <UserRound size={66} strokeWidth={1.4} color={muted} fill={muted} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text
            numberOfLines={1}
            style={{
              color: ink,
              fontSize: 21,
              fontFamily: fontsReady ? 'Geist_600SemiBold' : undefined,
            }}
          >
            {profile?.name || 'Employee'}
          </Text>
          <Text style={{ color: red, fontSize: 16, fontFamily: 'Geist_500Medium', marginTop: 2 }}>
            {state}
          </Text>
          {[
            [
              'Planned',
              shift ? formatTime(shift.planned_start) + ' – ' + formatTime(shift.planned_end) : '—',
            ],
            ['Actual start', entry ? formatTime(entry.clock_in) : '—'],
            [
              'Break',
              entry?.breaks.length
                ? Math.floor(breaksTaken / 60000) + ' of ' + required + ' min taken'
                : shift
                  ? required + ' min required'
                  : '—',
            ],
          ].map(([label, value]) => (
            <View key={label} style={{ flexDirection: 'row', marginTop: 5 }}>
              <Text
                style={{ fontFamily: 'Geist_400Regular', fontSize: 14, width: 90, color: muted }}
              >
                {label}
              </Text>
              <Text style={{ fontFamily: 'Geist_500Medium', fontSize: 14, color: ink, flex: 1 }}>
                {value}
              </Text>
            </View>
          ))}
        </View>
      </Animated.View>
      <View style={[s.net, { borderBottomColor: ink }]}>
        <Text style={{ color: muted, fontSize: 14 }}>
          {activeBreak ? 'Break time' : entry ? 'Net time' : shift ? 'Shift starts at' : 'Today'}
        </Text>
        <Text
          style={{
            color: ink,
            fontSize: 58,
            letterSpacing: -2,
            lineHeight: 67,
            fontVariant: ['tabular-nums'],
            fontFamily: fontsReady ? 'Geist_500Medium' : undefined,
          }}
        >
          {activeBreak
            ? timer(now - Date.parse(activeBreak.start_at))
            : entry
              ? timer(netMs)
              : shift
                ? formatTime(shift.planned_start)
                : 'Day off'}
        </Text>
      </View>
      {activeBreak && (
        <Text style={{ textAlign: 'center', color: ink, fontFamily: 'Geist_500Medium' }}>
          Worked · {timer(netMs)}
        </Text>
      )}
      {due && (
        <Text style={{ color: red, paddingTop: 8, fontFamily: 'Geist_500Medium' }}>
          {Math.ceil(required - breaksTaken / 60000)} min of required break remaining
        </Text>
      )}
      <ClockTimeline entry={entry} shift={shift} ink={ink} muted={muted} red={red} line={line} />
      {done && (
        <Text
          style={{
            color: ink,
            fontFamily: 'Geist_500Medium',
            textAlign: 'center',
            marginBottom: 12,
          }}
        >
          Shift saved · {state}
        </Text>
      )}
      <ClockActions
        c={c}
        ink={ink}
        muted={muted}
        entry={entry}
        shift={shift}
        activeBreak={activeBreak}
        done={done}
        busy={busy}
        confirm={confirm}
        setConfirm={setConfirm}
        reduced={reduced}
        netMs={netMs}
        breaksTaken={breaksTaken}
        onAction={onAction}
        onHistory={onHistory}
        onShifts={onShifts}
      />
    </View>
  )
}
