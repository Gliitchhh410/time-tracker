import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import { add, dateKey, dayLabel, duration, time } from '../../shared/utils/clock'
import { type, type Colors } from '../../shared/theme'
import { LoadingSkeleton } from './LoadingSkeleton'
import { Slide } from '../../shared/ui/Motion'
import { EmptyState } from '../../shared/ui/EmptyState'
import type { Entry, Shift } from '../../../../shared/api'

export function Week({
  c,
  start,
  today,
  move,
  offset,
  history,
  pending,
  entries,
  shifts,
}: {
  c: Colors
  start: string
  today: string
  move: (delta: number) => void
  offset: number
  history: boolean
  pending: boolean
  entries: Entry[]
  shifts: Shift[]
}) {
  const [hovered, hover] = useState(false)
  const [expanded, setExpanded] = useState('')
  const end = add(start, 6)
  const date = (d: string) => dayLabel(d, { month: 'short', day: 'numeric' })
  const label = (d: string) =>
    d === today ? 'Today' : dayLabel(d, { weekday: 'short', month: 'short', day: 'numeric' })
  const closed = entries.filter((e) => e.clock_out).reverse()
  const total = (key: 'net_seconds' | 'overtime_seconds') =>
    duration(Math.floor(closed.reduce((s, e) => s + e[key], 0) / 60))
  const row = {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  } as const
  const card = { minHeight: 80, borderTopWidth: 1, borderColor: c.line, paddingVertical: 14 }
  const days = Array.from({ length: 7 }, (_, i) => add(start, i)).filter(
    (d) => offset !== 0 || d >= today,
  )
  return (
    <View style={{ marginHorizontal: 21 }}>
      <View
        style={[row, { marginTop: 16, borderBottomWidth: history ? 1 : 0, borderColor: c.ink }]}
      >
        {[-1, 0, 1].map((n) =>
          n === 0 ? (
            <Slide index={offset} key={0}>
              <Text style={type(c.ink, 15, 5)}>
                {date(start)} – {date(end)}, {end.slice(0, 4)}
              </Text>
            </Slide>
          ) : (
            <Pressable
              accessibilityLabel={n < 0 ? 'Previous week' : 'Next week'}
              accessibilityRole="button"
              key={n}
              onPress={() => move(n)}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? c.soft : 'transparent',
              })}
            >
              {n < 0 ? (
                <ChevronLeft color={c.ink} size={20} />
              ) : (
                <ChevronRight color={c.ink} size={20} />
              )}
            </Pressable>
          ),
        )}
      </View>
      <Slide index={offset} amount={32} ms={270} pending={pending}>
        {pending ? (
          <LoadingSkeleton c={c} layout={history ? 'history' : 'shifts'} />
        ) : history ? (
          <>
            <View style={[row, { paddingTop: 14, paddingBottom: 26 }]}>
              {(['net_seconds', 'overtime_seconds'] as const).map((k, i) => (
                <View key={k}>
                  <Text style={type(c.ink, 14)}>{i ? 'Overtime' : 'Net hours'}</Text>
                  <Text style={type(c.ink, 25, 6)}>{total(k)}</Text>
                </View>
              ))}
            </View>
            {!closed.length && <EmptyState c={c} message="No completed entries this week." />}
            {closed.map((e) => (
              <Pressable
                key={e.id}
                accessibilityRole="button"
                accessibilityState={{ expanded: expanded === e.id }}
                onPress={() => setExpanded(expanded === e.id ? '' : e.id)}
                style={({ pressed }) => [
                  card,
                  { backgroundColor: pressed ? c.soft : 'transparent' },
                ]}
              >
                <View style={row}>
                  <View>
                    <Text style={type(c.ink, 18, 6)}>{label(dateKey(Date.parse(e.clock_in)))}</Text>
                    <Text style={type(c.mute)}>
                      {time(Date.parse(e.clock_in))} – {time(Date.parse(e.clock_out!))}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={type(c.ink, 16, 5)}>
                      {duration(Math.floor(e.net_seconds / 60))}
                    </Text>
                    <Text style={type(c.accent, 15, 5)}>
                      {e.status[0].toUpperCase() + e.status.slice(1)}
                    </Text>
                  </View>
                </View>
                {expanded === e.id && (
                  <View style={{ paddingTop: 12, gap: 6 }}>
                    <Text style={type(c.mute)}>
                      {e.shift.location} · Overtime {duration(Math.floor(e.overtime_seconds / 60))}
                    </Text>
                    {e.breaks.length ? (
                      e.breaks.map((b) => (
                        <Text key={b.id} style={type(c.mute)}>
                          Break {time(Date.parse(b.start_at))} –{' '}
                          {b.end_at ? time(Date.parse(b.end_at)) : 'Ongoing'}
                        </Text>
                      ))
                    ) : (
                      <Text style={type(c.mute)}>No breaks recorded</Text>
                    )}
                    {!!e.correction_note && (
                      <Text style={type(c.mute)}>Correction · {e.correction_note}</Text>
                    )}
                  </View>
                )}
              </Pressable>
            ))}
          </>
        ) : shifts.length ? (
          days.map((d) => {
            const s = shifts.find((s) => dateKey(Date.parse(s.planned_start)) === d)
            return (
              <View key={d} style={[row, card]}>
                <View>
                  <Text style={type(c.ink, 18, 6)}>{label(d)}</Text>
                  <Text style={type(c.mute)}>
                    {s
                      ? time(Date.parse(s.planned_start)) + ' – ' + time(Date.parse(s.planned_end))
                      : 'Day off'}
                  </Text>
                </View>
                <Text numberOfLines={2} style={[type(c.accent, 15, 5), { flexShrink: 1 }]}>
                  {s?.location}
                </Text>
              </View>
            )
          })
        ) : (
          <EmptyState c={c} message="No shifts scheduled this week." style={{ marginTop: 14 }} />
        )}
        {offset !== 0 && (
          <Pressable
            accessibilityRole="button"
            onPress={() => move(-offset)}
            onHoverIn={() => hover(true)}
            onHoverOut={() => hover(false)}
            style={({ pressed }) => ({
              alignSelf: 'center',
              minHeight: 44,
              paddingHorizontal: 12,
              justifyContent: 'center',
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Text
              style={[
                type(c.accent, 14, 5),
                { textDecorationLine: hovered ? 'underline' : 'none' },
              ]}
            >
              This week
            </Text>
          </Pressable>
        )}
      </Slide>
    </View>
  )
}
