import { forwardRef, useEffect, useRef, useState, type ComponentRef } from 'react'
import {
  Animated,
  ScrollView,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
  type LayoutChangeEvent,
} from 'react-native'

type Props = ScrollViewProps & { indicatorColor?: string }

export const ScrollArea = forwardRef<ComponentRef<typeof ScrollView>, Props>(function ScrollArea(
  {
    indicatorColor = '#75675F',
    style,
    onLayout,
    onContentSizeChange,
    onScroll,
    onScrollBeginDrag,
    onScrollEndDrag,
    onMomentumScrollEnd,
    ...props
  },
  ref,
) {
  const [viewportHeight, setViewportHeight] = useState(0)
  const [contentHeight, setContentHeight] = useState(0)
  const scrollY = useRef(new Animated.Value(0)).current
  const opacity = useRef(new Animated.Value(0)).current
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const trackHeight = Math.max(0, viewportHeight - 12)
  const thumbHeight =
    contentHeight > viewportHeight && viewportHeight > 0
      ? Math.max(24, (trackHeight * viewportHeight) / contentHeight)
      : 0
  const maxScroll = Math.max(1, contentHeight - viewportHeight)
  const maxTravel = Math.max(0, trackHeight - thumbHeight)

  function reveal() {
    if (timer.current) clearTimeout(timer.current)
    else opacity.setValue(0.72)
    timer.current = setTimeout(() => {
      timer.current = null
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start()
    }, 520)
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
      scrollY.stopAnimation()
      opacity.stopAnimation()
    },
    [opacity, scrollY],
  )

  const handleLayout = (event: LayoutChangeEvent) => {
    setViewportHeight(event.nativeEvent.layout.height)
    onLayout?.(event)
  }
  const handleContentSize = (width: number, height: number) => {
    setContentHeight(height)
    onContentSizeChange?.(width, height)
  }
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    reveal()
    onScroll?.(event)
  }
  const translateY = scrollY.interpolate({
    inputRange: [0, maxScroll],
    outputRange: [0, maxTravel],
    extrapolate: 'clamp',
  })

  return (
    <View style={[{ flex: 1 }, style]}>
      <Animated.ScrollView
        {...props}
        ref={ref}
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        onLayout={handleLayout}
        onContentSizeChange={handleContentSize}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
          useNativeDriver: true,
          listener: handleScroll,
        })}
        onScrollBeginDrag={(event) => {
          reveal()
          onScrollBeginDrag?.(event)
        }}
        onScrollEndDrag={(event) => {
          reveal()
          onScrollEndDrag?.(event)
        }}
        onMomentumScrollEnd={(event) => {
          reveal()
          onMomentumScrollEnd?.(event)
        }}
        scrollEventThrottle={props.scrollEventThrottle ?? 16}
      />
      {thumbHeight > 0 && (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: 6, bottom: 6, right: 3, width: 3 }}
        >
          <Animated.View
            testID="scroll-thumb"
            style={{
              height: thumbHeight,
              borderRadius: 2,
              backgroundColor: indicatorColor,
              opacity,
              transform: [{ translateY }],
            }}
          />
        </View>
      )}
    </View>
  )
})

ScrollArea.displayName = 'ScrollArea'
