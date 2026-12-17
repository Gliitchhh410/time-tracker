import { useEffect, useRef, type ReactNode } from 'react'
import { Animated, View } from 'react-native'
import { Coffee, Square } from 'lucide-react-native'
import type { Entry, Shift } from '../../../../shared/api'
import { Action } from '../../shared/ui/Controls'
import { type Colors, type as textStyle } from '../../shared/theme'
import { timer } from '../../shared/utils/clock'
import { clockStyles as s } from './clockStyles'

export function ClockActions({
  c,
  ink,
  muted,
  entry,
  shift,
  activeBreak,
  done,
  busy,
  confirm,
  reduced,
  setConfirm,
  netMs,
  breaksTaken,
  onAction,
  onHistory,
  onShifts,
}: {
  c: Colors
  ink: string
  muted: string
  entry: Entry | null
  shift: Shift | null
  activeBreak: Entry['breaks'][number] | undefined
  done: boolean
  busy: boolean
  confirm: boolean
  reduced: boolean
  setConfirm: (confirm: boolean) => void
  netMs: number
  breaksTaken: number
  onAction: (path: string, method: string, body: object) => void
  onHistory: () => void
  onShifts: () => void
}) {
  const confirmMotion = useRef(new Animated.Value(0)).current
  useEffect(() => {
    confirmMotion.stopAnimation()
    Animated.timing(confirmMotion, {
      toValue: confirm ? 1 : 0,
      duration: reduced ? 0 : 180,
      useNativeDriver: true,
    }).start()
  }, [confirm, confirmMotion, reduced])
  return (
    <View style={s.controls}>
      {confirm ? (
        <Animated.View
          style={[
            s.confirm,
            {
              opacity: confirmMotion,
              transform: [
                {
                  translateY: confirmMotion.interpolate({
                    inputRange: [0, 1],
                    outputRange: [5, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <AnimatedText color={ink} size={16} weight={5}>
            Clock out with {timer(netMs)} worked?
          </AnimatedText>
          <AnimatedText color={muted} size={14}>
            Break time deducted · {Math.floor(breaksTaken / 60000)} min
          </AnimatedText>
          <Action
            c={c}
            primary
            disabled={busy}
            label="Confirm clock out"
            press={() => {
              setConfirm(false)
              onAction('/time-entries/clock-out', 'POST', {})
            }}
          />
          <Action c={c} label="Keep working" press={() => setConfirm(false)} />
        </Animated.View>
      ) : !entry ? (
        shift ? (
          <Action
            c={c}
            primary
            disabled={busy}
            label="Clock in"
            press={() => onAction('/time-entries/clock-in', 'POST', {})}
          />
        ) : (
          <Action c={c} outline label="View weekly shifts" press={onShifts} />
        )
      ) : done ? (
        <Action c={c} primary label="View history" press={onHistory} />
      ) : activeBreak ? (
        <Action
          c={c}
          primary
          disabled={busy}
          label="End break"
          icon={<Coffee color="#FFF9F1" size={19} />}
          press={() => onAction('/breaks/' + activeBreak.id + '/end', 'PATCH', {})}
        />
      ) : (
        <View style={{ gap: 7 }}>
          <Action
            c={c}
            outline
            disabled={busy}
            label="Start break"
            icon={<Coffee color={ink} size={19} />}
            press={() => onAction('/time-entries/' + entry.id + '/breaks', 'POST', {})}
          />
          <Action
            c={c}
            primary
            disabled={busy}
            label="Clock out"
            icon={<Square color="#FFF9F1" size={18} />}
            press={() => setConfirm(true)}
          />
        </View>
      )}
    </View>
  )
}

function AnimatedText({
  children,
  color,
  size,
  weight = 4,
}: {
  children: ReactNode
  color: string
  size: number
  weight?: 4 | 5
}) {
  return (
    <Animated.Text style={[textStyle(color, size, weight), { textAlign: 'center' }]}>
      {children}
    </Animated.Text>
  )
}
