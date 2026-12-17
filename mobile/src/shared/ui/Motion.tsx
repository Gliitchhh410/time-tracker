import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Animated, Easing, Platform, View } from 'react-native'
import { useReducedMotion } from '../../hooks/useReducedMotion'

export function Slide({
  children,
  index,
  amount = 20,
  ms = 240,
  flex = false,
  pending = false,
}: {
  children: ReactNode
  index: number
  amount?: number
  ms?: number
  flex?: boolean
  pending?: boolean
}) {
  const reduced = useReducedMotion()
  const last = useRef(index)
  const [value] = useState(() => new Animated.Value(0))
  const startOpacity = flex ? 0.65 : 0.18
  const ref = useRef<React.ComponentRef<typeof View>>(null)
  const style = useMemo(
    () => ({
      flex: flex ? 1 : undefined,
      opacity: value.interpolate({
        inputRange: [-1, 0, 1],
        outputRange: [startOpacity, 1, startOpacity],
      }),
      transform: [{ translateX: Animated.multiply(value, amount) }],
    }),
    [amount, flex, value, startOpacity],
  )
  useLayoutEffect(() => {
    if (pending) {
      value.setValue(0)
      return
    }
    const direction = Math.sign(index - last.current)
    last.current = index
    if (!direction || reduced) {
      value.setValue(0)
      return
    }
    // Browser compositor animations stay independent of React renders and fetches.
    const element = ref.current
    if (Platform.OS === 'web' && element instanceof HTMLElement && element.animate) {
      const motion = element.animate(
        [
          { opacity: startOpacity, transform: 'translateX(' + direction * amount + 'px)' },
          { opacity: 1, transform: 'translateX(0px)' },
        ],
        { duration: ms, easing: 'cubic-bezier(.2,.75,.25,1)' },
      )
      return () => motion.cancel()
    }
    value.setValue(direction)
    const motion = Animated.timing(value, {
      toValue: 0,
      duration: ms,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    })
    motion.start()
    return () => motion.stop()
  }, [index, pending, reduced, value, amount, ms, startOpacity])
  return (
    <Animated.View ref={ref} style={style} renderToHardwareTextureAndroid={flex}>
      {children}
    </Animated.View>
  )
}
