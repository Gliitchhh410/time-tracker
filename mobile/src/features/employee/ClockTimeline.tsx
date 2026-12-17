import { Text, View } from 'react-native'
import type { Entry, Shift } from '../../../../shared/api'

const formatTime = (value: string) =>
  new Date(value).toLocaleTimeString('en-GB', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
  })

export function ClockTimeline({
  entry,
  shift,
  ink,
  muted,
  red,
  line,
}: {
  entry: Entry | null
  shift: Shift | null
  ink: string
  muted: string
  red: string
  line: string
}) {
  const done = Boolean(entry?.clock_out)
  return (
    <View style={{ flexGrow: 1, paddingTop: 17, paddingBottom: 12 }}>
      {entry ? (
        <>
          <TimelineItem
            time={formatTime(entry.clock_in)}
            label="Clocked in"
            ink={ink}
            red={red}
            line={line}
          />
          {entry.breaks.flatMap((item) => [
            <TimelineItem
              key={`${item.id}-start`}
              time={formatTime(item.start_at)}
              label="Break started"
              ink={ink}
              red={red}
              line={line}
            />,
            ...(item.end_at
              ? [
                  <TimelineItem
                    key={`${item.id}-end`}
                    time={formatTime(item.end_at)}
                    label="Back to work"
                    ink={ink}
                    red={red}
                    line={line}
                  />,
                ]
              : []),
          ])}
          {done ? (
            <TimelineItem
              time={formatTime(entry.clock_out!)}
              label="Clocked out"
              ink={ink}
              red={red}
              line={line}
              last
            />
          ) : shift ? (
            <TimelineItem
              time={formatTime(shift.planned_end)}
              label="Planned finish"
              ink={muted}
              red={red}
              line={line}
              future
              last
            />
          ) : null}
        </>
      ) : shift ? (
        <>
          <TimelineItem
            time={formatTime(shift.planned_start)}
            label="Planned start"
            ink={muted}
            red={red}
            line={line}
            future
          />
          <TimelineItem
            time={formatTime(shift.planned_end)}
            label="Planned finish"
            ink={muted}
            red={red}
            line={line}
            future
            last
          />
        </>
      ) : (
        <Text style={{ color: muted, paddingVertical: 12 }}>No shift scheduled for today.</Text>
      )}
    </View>
  )
}

function TimelineItem({
  time,
  label,
  ink,
  red,
  line,
  future = false,
  last = false,
}: {
  time: string
  label: string
  ink: string
  red: string
  line: string
  future?: boolean
  last?: boolean
}) {
  return (
    <View
      style={{
        minHeight: 35,
        flexDirection: 'row',
        alignItems: 'flex-start',
        position: 'relative',
        paddingLeft: 27,
        flexGrow: last ? 0 : 1,
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: 6,
          left: 4,
          width: 8,
          height: 8,
          borderRadius: 5,
          backgroundColor: future ? 'transparent' : red,
          borderWidth: 1,
          borderColor: red,
          zIndex: 2,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: 7.5,
          top: 14,
          bottom: -6,
          width: 1,
          backgroundColor: line,
          opacity: last ? 0 : 1,
        }}
      />
      <Text
        style={{
          fontFamily: 'Geist_500Medium',
          width: 72,
          color: ink,
          fontSize: 15,
          fontVariant: ['tabular-nums'],
        }}
      >
        {time}
      </Text>
      <Text
        style={{
          fontFamily: 'Geist_400Regular',
          color: ink,
          fontSize: 15,
          opacity: future ? 0.72 : 1,
        }}
      >
        {label}
      </Text>
    </View>
  )
}
