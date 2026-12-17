import { memo, useLayoutEffect, useRef, useState } from 'react'
import { Animated, Pressable, Text, View } from 'react-native'
import { Clock3, CalendarDays, History, UserRound } from 'lucide-react-native'
import { palette, type } from '../../shared/theme'
import { useReducedMotion } from '../../hooks/useReducedMotion'

const tabs = ['Clock', 'Shifts', 'History', 'Profile']
const icons = [Clock3, CalendarDays, History, UserRound]

export const EmployeeTabs = memo(function EmployeeTabs({
  tab,
  onSelect,
  dark,
}: {
  tab: number
  onSelect: (index: number) => void
  dark: boolean
}) {
  const [width, setWidth] = useState(0)
  const indicator = useRef(new Animated.Value(0)).current
  const reduced = useReducedMotion()
  const colors = palette(dark)

  useLayoutEffect(() => {
    const motion = Animated.timing(indicator, {
      toValue: (tab * width) / 4,
      duration: reduced ? 0 : 200,
      useNativeDriver: true,
    })
    motion.start()
    return () => motion.stop()
  }, [tab, width, reduced, indicator])

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ borderTopWidth: 1, borderColor: colors.ink, flexDirection: 'row', height: 70 }}
    >
      <Animated.View
        style={{
          position: 'absolute',
          top: -1,
          height: 3,
          backgroundColor: colors.accent,
          width: '25%',
          transform: [{ translateX: indicator }],
        }}
      />
      {icons.map((Icon, index) => (
        <Pressable
          key={tabs[index]}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === index }}
          onPress={() => onSelect(index)}
          style={({ pressed }) => ({
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            backgroundColor: pressed ? colors.soft : 'transparent',
          })}
        >
          <Icon size={20} strokeWidth={1.55} color={tab === index ? colors.accent : colors.ink} />
          <Text style={type(tab === index ? colors.accent : colors.ink, 14, tab === index ? 6 : 5)}>
            {tabs[index]}
          </Text>
        </Pressable>
      ))}
    </View>
  )
})
