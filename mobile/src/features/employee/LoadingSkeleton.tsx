import { Animated, View } from 'react-native'
import { useEffect, useRef } from 'react'
import type { Colors } from '../../shared/theme'
import { useReducedMotion } from '../../hooks/useReducedMotion'

type Layout = 'clock' | 'shifts' | 'history'

function Bar({ width, height = 12, color }: { width: number; height?: number; color: string }) {
  return <View style={{ width, height, borderRadius: height / 2, backgroundColor: color }} />
}

export function LoadingSkeleton({ c, layout }: { c: Colors; layout: Layout }) {
  const opacity = useRef(new Animated.Value(0.85)).current
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced) {
      opacity.setValue(0.85)
      return
    }
    const pulse = Animated.loop(
      Animated.sequence(
        [0.55, 1].map((toValue) =>
          Animated.timing(opacity, {
            toValue,
            duration: 760,
            useNativeDriver: true,
            isInteraction: false,
          }),
        ),
      ),
    )
    pulse.start()
    return () => pulse.stop()
  }, [opacity, reduced])
  const primary = c.ink + '30',
    secondary = c.ink + '1C',
    accent = c.accent + '38'
  const row = {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  } as const
  const history = layout === 'history'
  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityLabel={'Loading ' + layout}
      style={{ opacity }}
    >
      {layout === 'clock' ? (
        <View style={{ alignItems: 'center', marginHorizontal: 21, paddingTop: 32, gap: 20 }}>
          <Bar width={142} height={24} color={primary} />
          <Bar width={106} color={secondary} />
          <View
            style={{
              ...row,
              justifyContent: 'flex-start',
              width: '100%',
              gap: 16,
              paddingVertical: 20,
              borderColor: c.line,
              borderTopWidth: 1,
              borderBottomWidth: 1,
            }}
          >
            <Bar width={68} height={68} color={secondary} />
            <View style={{ gap: 12 }}>
              <Bar width={137} height={15} color={primary} />
              <Bar width={78} color={accent} />
              <Bar width={118} color={secondary} />
            </View>
          </View>
          <Bar width={80} color={secondary} />
          <Bar width={196} height={38} color={primary} />
        </View>
      ) : (
        <>
          {history && (
            <View style={{ ...row, paddingTop: 18, paddingBottom: 26 }}>
              {[false, true].map((right) => (
                <View
                  key={String(right)}
                  style={{ gap: 9, alignItems: right ? 'flex-end' : 'flex-start' }}
                >
                  <Bar width={65} height={11} color={secondary} />
                  <Bar width={85} height={20} color={primary} />
                </View>
              ))}
            </View>
          )}
          {[72, 101, 88, 95].map((width, i) => (
            <View
              key={width}
              style={{ ...row, height: 80, borderTopWidth: 1, borderColor: c.line + '99' }}
            >
              <View style={{ gap: 10 }}>
                <Bar width={width} height={15} color={primary} />
                <Bar width={i % 2 ? 86 : 108} color={secondary} />
              </View>
              <View style={{ gap: 10, alignItems: 'flex-end' }}>
                {history && <Bar width={56} height={14} color={primary} />}
                <Bar width={i % 2 ? 68 : 58} color={accent} />
              </View>
            </View>
          ))}
        </>
      )}
    </Animated.View>
  )
}
